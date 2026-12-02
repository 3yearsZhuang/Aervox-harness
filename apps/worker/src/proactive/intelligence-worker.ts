import type { ModelGenerationPort } from "@aervox/host-runtime/modules/ecosystem/llm/index";
/**
 * Deterministic local engine for the twelve proactive intelligence capabilities.
 *
 * CR-032：第 4 步触发调度已插件化——
 * - 规则真源 = 插件清单声明（主库 plugins.proactive_spec_json）+ 内置规则（plugin_id 为空）；
 * - 周期开头把启用的插件声明物化进 vault proactive_trigger_rules（plugin_id 标记）；
 * - 所有候选（内置 + 插件）统一经全局防打扰裁决器（ProactiveArbitrator）裁决；
 * - 插件规则命中后走主动回合调度：vault proactive_actions 账本 + One-shot 关怀话术
 *   组合器 + 主库通知（payload 携带表现声明，API 经 SSE 直推多端）。
 */
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import {
  calendarDateLabel,
  calendarDayRange,
  DEFAULT_BUDGET_POLICY,
  isProfileSourceId,
  PLUGIN_SENSOR_PERMISSION,
  pluginProactiveSpecSchema,
} from "@aervox/contracts";
import type {
  PluginProactiveSpec,
  ProactiveBudgetState,
  ProactiveReceipt,
  SituationModelV1,
} from "@aervox/contracts";
import type { ProactiveFeatureFlag } from "@aervox/config";
import {
  proactiveProfileRevisions,
} from "@aervox/schema";
import type {
  AervoxDatabase,
  BudgetRow,
  IntelligenceTriggerRule,
  SqliteExtensionRepository,
  SqliteMemoryRepository,
  SqlitePersonaRepository,
  SqlitePlatformRepository,
  SqliteProactiveIntelligenceRepository,
  SqliteProactiveBudgetRepository,
  SqliteProactiveProfileRepository,
  SqliteProactiveSituationRepository,
  SqlitePerceptionEventRepository,
  SqliteSkillRegistryRepository,
  LocalContext,
} from "@aervox/repositories";
import { arbitrate, DEFAULT_GLOBAL_QUIET_HOURS, DEFAULT_MAX_DISPATCHES_PER_HOUR } from "./arbitrator.js";
import {
  evaluateTriggerRule,
  materializePluginTriggerRules,
  type ProactivePluginDeclaration,
  type RuleEvaluation,
} from "./rule-engine.js";
import { composeProactiveMessage } from "./composer.js";
import { arbitrateWithBudget } from "./budget-gate.js";
import { canonicalDslHash, evaluateDslExpression, staticCheckDsl } from "./dsl-engine.js";
import { resolveProactiveTurnContext } from "./turn-context.js";
import {
  BUILTIN_SITUATION_RULES,
  compareBuiltInRuleParity,
  projectLegacySituationShadow,
} from "./situation-projector.js";

const hash = (value: string): string => createHash("sha256").update(value).digest("hex").slice(0, 20);
const id = (prefix: string, value: string): string => `${prefix}_${hash(value)}`;
const DAY_MS = 24 * 60 * 60 * 1000;
type TimelineInput = Parameters<SqliteProactiveIntelligenceRepository["createTimelineEvent"]>[1];

/** 插件规则最小冷却下限（秒）：防止 cooldown=0 且条件恒真的规则逐节拍刷屏 */
const MIN_PLUGIN_COOLDOWN_SECONDS = 60;

/** 本周（周一起）的本地日历区间：日标签用于复盘身份，ISO 边界用于按时间筛选。 */
function localWeekRange(now: Date): {label: {start: string; end: string}; startIso: string; endIso: string} {
  const [year, month, day] = calendarDateLabel(now).split("-").map(Number) as [number, number, number];
  const monday = new Date(year, month - 1, day, 0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() || 7) - 1));
  const nextMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    label: {start: calendarDateLabel(monday), end: calendarDateLabel(sunday)},
    startIso: monday.toISOString(),
    endIso: nextMonday.toISOString(),
  };
}

export interface ProactiveIntelligenceCycleContext {
  db: AervoxDatabase;
  profileRepo: SqliteProactiveProfileRepository;
  intelligenceRepo: SqliteProactiveIntelligenceRepository;
  platformRepo?: SqlitePlatformRepository;
  workerId: string;
  now?: () => Date;
  /** CR-032：主库插件声明与感知源授权读取（缺省时插件化调度降级关闭） */
  extensionRepo?: SqliteExtensionRepository;
  /** CR-032：关怀话术组合器依赖 */
  modelGeneration?: ModelGenerationPort;
  skillRegistry?: SqliteSkillRegistryRepository;
  personaRepo?: SqlitePersonaRepository;
  memoryRepo?: SqliteMemoryRepository;
  perceptionRepo?: SqlitePerceptionEventRepository;
  /** CR-036 E1：默认关闭的 SituationModel 影子投影。 */
  situationRepo?: SqliteProactiveSituationRepository;
  budgetRepo?: SqliteProactiveBudgetRepository;
  proactiveFeatureFlags?: ReadonlySet<ProactiveFeatureFlag>;
  /** 全局静音窗口（本地时区 HH:mm）；缺省 22:00-07:00 */
  globalQuietHours?: {start: string; end: string};
  /** 全局频次水位（次/小时）；缺省 3 */
  maxDispatchesPerHour?: number;
}

export interface ProactiveIntelligenceCycleResult {
  tenants: number;
  timeline: number;
  projects: number;
  workflows: number;
  triggers: number;
  verifications: number;
  conflicts: number;
  preparations: number;
  attention: number;
  drift: number;
  relationships: number;
  scenes: number;
  reviews: number;
  /** CR-032：本次周期物化的插件规则数 / 实际派发的主动回合数 */
  materializedRules: number;
  dispatches: number;
  /** CR-036 E1：完成影子投影的 profile 数与新旧规则差异数。 */
  projections: number;
  parityMismatches: number;
  budgetReceipts: number;
  perceptionEvents: number;
}

/**
 * CR-032 §4.3 主动回合调度：命中规则 → vault 账本（pending→approved→running→executed）
 * → One-shot 关怀话术组合器 → 主库通知（payload 携带表现声明）。
 * 返回派发结果（含话术与表现声明）；账本/授权失败向上抛出由调用方记录 failed_dispatch。
 */
async function dispatchProactiveTurn(
  ctx: ProactiveIntelligenceCycleContext,
  localCtx: LocalContext,
  profile: {id: string},
  rule: IntelligenceTriggerRule,
  evaluation: RuleEvaluation,
  declarations: ProactivePluginDeclaration[],
  now: Date,
): Promise<{actionId: string; message: string; source: "llm" | "template"; presentation: {animation?: string; bubblePreset?: string} | null}> {
  const pluginId = rule.pluginId ?? "builtin";
  const actionSpec = rule.pluginId
    ? ((rule.action as {presentation?: {animation?: string; bubblePreset?: string} | null} | undefined)?.presentation ?? null)
    : null;
  const declaration = declarations.find((item) => item.pluginId === rule.pluginId) ?? null;

  const skillContent = rule.pluginId
    ? await loadPluginSkillContent(ctx.skillRegistry, undefined, rule.pluginId)
    : null;
  const resolvedContext = ctx.proactiveFeatureFlags?.has("proactive_persona")
    ? await resolveProactiveTurnContext({
        ctx: localCtx,
        personaRepo: ctx.personaRepo!,
        memoryRepo: ctx.memoryRepo!,
        skillRegistry: ctx.skillRegistry,
        evidenceText: `${evaluation.reason}\n${JSON.stringify(evaluation.cause)}`,
        pluginId: rule.pluginId ?? null,
      })
    : null;
  const compose = await composeProactiveMessage({
    modelGeneration: ctx.modelGeneration,
    input: {
      ctx: localCtx,
      pluginId,
      pluginName: declaration?.pluginName ?? pluginId,
      ruleName: rule.name,
      triggerType: rule.triggerType,
      evidence: {summary: evaluation.reason, facts: evaluation.cause},
      skillContent,
      bubblePreset: actionSpec?.bubblePreset ?? null,
      turnContext: resolvedContext?.turnContext,
      memoryContext: resolvedContext?.memoryContext,
    },
  });

  const actionId = id("pact", `${profile.id}:${rule.id}:${now.toISOString()}`);
  const action = await ctx.profileRepo.createAction(localCtx, {
    id: actionId,
    revisionId: profile.id,
    actionType: "proactive_dispatch",
    target: pluginId,
    request: {ruleId: rule.id, triggerType: rule.triggerType, cause: evaluation.cause},
    authorizationScope: "action.local",
    actionGrantRevision: "",
    requestedBy: rule.pluginId ? `plugin:${rule.pluginId}` : "builtin_rules",
    reversible: true,
    external: false,
  });
  await ctx.profileRepo.updateAction(localCtx, action.id, {state: "approved", actorId: "proactive-arbitrator"});
  await ctx.profileRepo.updateAction(localCtx, action.id, {state: "running", actorId: "proactive-dispatcher"});
  await ctx.profileRepo.updateAction(localCtx, action.id, {
    state: "executed",
    actorId: "proactive-dispatcher",
    outcome: {
      kind: "plugin_dispatch",
      pluginId,
      ruleId: rule.id,
      title: rule.name,
      message: compose.message,
      source: compose.source,
      presentation: actionSpec,
      evidence: evaluation.cause,
    },
  });
  return {actionId: action.id, message: compose.message, source: compose.source, presentation: actionSpec};
}

async function activeProfiles(ctx: ProactiveIntelligenceCycleContext) {
  return ctx.db.select({
    id: proactiveProfileRevisions.id,
  }).from(proactiveProfileRevisions).where(and(
    eq(proactiveProfileRevisions.status, "active"),
    eq(proactiveProfileRevisions.desiredState, "enabled"),
  ));
}

/** 从主库加载插件主动声明（fail-closed：声明经清单 zod 校验，非法声明跳过该插件） */
async function loadPluginDeclarations(extensionRepo: SqliteExtensionRepository): Promise<ProactivePluginDeclaration[]> {
  const [plugins, grants] = await Promise.all([
    extensionRepo.listPlugins(),
    extensionRepo.listActiveGrantsByPermission({workspaceId: "local", subjectUserId: "local"}, PLUGIN_SENSOR_PERMISSION),
  ]);
  const grantedByPlugin = new Map<string, Set<string>>();
  for (const grant of grants) {
    const set = grantedByPlugin.get(grant.pluginId) ?? new Set<string>();
    set.add(grant.scope);
    grantedByPlugin.set(grant.pluginId, set);
  }
  const declarations: ProactivePluginDeclaration[] = [];
  for (const plugin of plugins) {
    const parsed = pluginProactiveSpecSchema.safeParse(plugin.proactiveSpecJson);
    if (!parsed.success) continue;
    const spec = parsed.data as PluginProactiveSpec;
    if (spec.triggers.length === 0) continue;
    declarations.push({
      pluginId: plugin.id,
      pluginName: plugin.id,
      enabled: plugin.enabled === 1 && (plugin.availability ?? "available") === "available",
      spec,
      grantedSensors: grantedByPlugin.get(plugin.id) ?? new Set<string>(),
    });
  }
  return declarations;
}

/** 读取插件 SKILL.md 全文（主动回合装配插件专有关怀心智） */
async function loadPluginSkillContent(
  skillRegistry: SqliteSkillRegistryRepository | undefined,
  skillsRootHint: string | undefined,
  pluginId: string,
): Promise<string | null> {
  try {
    const skills = await skillRegistry?.listSkills(true);
    const registration = skills?.find((skill) => skill.pluginId === pluginId);
    const contentPath = registration?.contentPath
      ?? (skillsRootHint ? `${skillsRootHint}/${pluginId}/${pluginId}/SKILL.md` : undefined);
    if (!contentPath) return null;
    const content = await fs.readFile(contentPath, "utf8");
    return content.trim() ? content : null;
  } catch {
    return null;
  }
}

/** 插件感知源授权复核：声明存在且清单声明的全部感知源均已授权（fail-closed 二次校验） */
function isDeclarationAuthorized(declarations: ProactivePluginDeclaration[], pluginId: string): boolean {
  const declaration = declarations.find((item) => item.pluginId === pluginId);
  if (!declaration) return false;
  return declaration.spec.sensors.every((sensor) => declaration.grantedSensors.has(sensor.sourceId));
}

function budgetState(row: BudgetRow, receiptPluginId: string | null = row.pluginId): ProactiveBudgetState {
  return {
    version: "proactive_budget_v1",
    scope: row.scope as "global" | "plugin",
    pluginId: receiptPluginId,
    budgetUnits: row.budgetUnits,
    maxUnits: row.maxUnits,
    consecutiveIgnores: row.consecutiveIgnores,
    reserveVersion: row.reserveVersion,
    policyVersion: row.policyVersion,
    updatedAt: row.updatedAt,
  };
}

export async function runProactiveIntelligenceCycle(
  ctx: ProactiveIntelligenceCycleContext,
): Promise<ProactiveIntelligenceCycleResult> {
  if (ctx.proactiveFeatureFlags?.has("proactive_dsl") && !ctx.proactiveFeatureFlags.has("situation_projection")) {
    throw new Error("proactive_dsl requires situation_projection");
  }
  if (ctx.proactiveFeatureFlags?.has("attention_budget") && !ctx.proactiveFeatureFlags.has("proactive_dsl")) {
    throw new Error("attention_budget requires proactive_dsl");
  }
  if (ctx.proactiveFeatureFlags?.has("proactive_persona") && (!ctx.personaRepo || !ctx.memoryRepo)) {
    throw new Error("proactive_persona requires Persona and Memory repositories");
  }
  if (ctx.proactiveFeatureFlags?.has("perception_events") && !ctx.proactiveFeatureFlags.has("situation_projection")) {
    throw new Error("perception_events requires situation_projection");
  }
  const now = (ctx.now ?? (() => new Date()))();
  const result: ProactiveIntelligenceCycleResult = {
    tenants: 0, timeline: 0, projects: 0, workflows: 0, triggers: 0, verifications: 0,
    conflicts: 0, preparations: 0, attention: 0, drift: 0, relationships: 0, scenes: 0, reviews: 0,
    materializedRules: 0, dispatches: 0, projections: 0, parityMismatches: 0, budgetReceipts: 0,
    perceptionEvents: 0,
  };

  for (const profile of await activeProfiles(ctx)) {
    const localCtx: LocalContext = {workspaceId: "local", subjectUserId: "local"};
    result.tenants += 1;
    let projectionEvents: Awaited<ReturnType<SqlitePerceptionEventRepository["consume"]>> = [];
    if (ctx.proactiveFeatureFlags?.has("perception_events")) {
      if (!ctx.perceptionRepo) throw new Error("perception_events requires SqlitePerceptionEventRepository");
      const distillationEvents = await ctx.perceptionRepo.consume(localCtx, "proactive-distiller-v1", 128);
      for (const event of distillationEvents) {
        const payload = event.payload && typeof event.payload === "object"
          ? event.payload as Record<string, unknown>
          : {};
        if (payload.revisionId !== profile.id || !isProfileSourceId(event.source)) {
          await ctx.perceptionRepo.markDead(localCtx, event.id);
          continue;
        }
        await ctx.profileRepo.createObservation(localCtx, {
          id: `observation_${event.eventId}`,
          revisionId: profile.id,
          sourceGrantId: event.sourceGrantId,
          sourceKey: event.source,
          observationType: typeof payload.eventType === "string" ? payload.eventType : `${event.source}.changed`,
          subjectKey: `device:${event.deviceId}`,
          payload,
          checksum: event.payloadDigest,
          algorithmVersion: "perception-event-v1",
          observedAt: event.occurredAt,
          normalizedAt: now.toISOString(),
        });
        result.perceptionEvents += 1;
      }
      const distillationMax = distillationEvents.at(-1)?.sequence;
      if (distillationMax !== undefined) {
        await ctx.perceptionRepo.ack(localCtx, "proactive-distiller-v1", distillationMax);
      }
      projectionEvents = await ctx.perceptionRepo.consume(localCtx, "situation-projector-v1", 128);
    }
    const [observations, actions, claims, initialTimeline] = await Promise.all([
      ctx.profileRepo.listObservations(localCtx, {revisionId: profile.id, limit: 500}),
      ctx.profileRepo.listActions(localCtx, {revisionId: profile.id, limit: 500}),
      ctx.profileRepo.listClaims(localCtx, {revisionId: profile.id, limit: 500}),
      ctx.intelligenceRepo.listTimeline(localCtx, {limit: 500}),
    ]);

    // 1. Unified personal timeline. Build the delta in memory and write it once;
    // repeated cycles therefore do no per-row SELECT→INSERT round trips.
    let timeline = initialTimeline;
    const knownTimelineChecksums = new Set(initialTimeline.map((event) => event.checksum));
    const timelineInputs: TimelineInput[] = [];
    const queueTimeline = (input: TimelineInput): void => {
      if (knownTimelineChecksums.has(input.checksum)) return;
      knownTimelineChecksums.add(input.checksum);
      timelineInputs.push(input);
    };
    for (const observation of observations) {
      const checksum = `observation:${observation.checksum}`;
      queueTimeline({
        id: id("timeline", checksum), revisionId: profile.id, sourceGrantId: observation.sourceGrantId,
        sourceKey: observation.sourceKey, eventType: observation.observationType,
        subjectKey: observation.subjectKey, title: observation.observationType,
        summary: typeof (observation.payload as {content?: unknown})?.content === "string"
          ? String((observation.payload as {content: string}).content).slice(0, 500) : null,
        payload: observation.payload, privacyClass: observation.sourceKey === "restricted.profile" ? "restricted" : "private",
        projectId: null, relationshipId: null, checksum, occurredAt: observation.observedAt,
      });
    }
    for (const action of actions) {
      const checksum = `action:${action.id}:${action.state}`;
      queueTimeline({
        id: id("timeline", checksum), revisionId: profile.id, sourceGrantId: null,
        sourceKey: "proactive.action", eventType: `action.${action.state}`, subjectKey: action.target,
        title: action.actionType, summary: action.error ?? null, payload: {state: action.state, scope: action.authorizationScope},
        privacyClass: "private", projectId: null, relationshipId: null, checksum,
        occurredAt: action.finishedAt ?? action.createdAt,
      });
    }
    if (timelineInputs.length > 0) {
      const insertedTimeline = await ctx.intelligenceRepo.createTimelineEvents(localCtx, timelineInputs);
      result.timeline += insertedTimeline.length;
      // A concurrent worker may have won a checksum race. Re-read only in that
      // uncommon case; the steady-state path uses the in-memory merged view.
      timeline = insertedTimeline.length === timelineInputs.length
        ? [...insertedTimeline, ...timeline]
            .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
            .slice(0, 500)
        : await ctx.intelligenceRepo.listTimeline(localCtx, {limit: 500});
    }
    const { label: localDate, startIso: dayStart, endIso: dayEnd } = calendarDayRange(now);
    const healthSamples = await ctx.intelligenceRepo.listHealthSamples(localCtx, {
      from: localDate,
      to: localDate,
      limit: 100,
    });
    const sleepMinutes = healthSamples.find((item) => item.metric === "sleep_minutes")?.value;
    const dailySteps = healthSamples.find((item) => item.metric === "steps")?.value;

    // 2. Project and intent graph from recurring subjects.
    const bySubject = new Map<string, typeof timeline>();
    for (const event of timeline) {
      const list = bySubject.get(event.subjectKey) ?? [];
      list.push(event);
      bySubject.set(event.subjectKey, list);
    }
    for (const [subjectKey, events] of bySubject) {
      if (events.length < 2 || subjectKey.length < 3) continue;
      await ctx.intelligenceRepo.upsertProject(localCtx, {
        id: id("project", subjectKey), revisionId: profile.id, title: subjectKey,
        objective: `Continue ${subjectKey}`, description: `Locally inferred from ${events.length} timeline events`,
        status: "active", priority: Math.min(100, 40 + events.length * 5), confidence: Math.min(95, 45 + events.length * 8),
        dueAt: null, lastActivityAt: events[0]?.occurredAt ?? null,
        sourceTimelineIds: events.slice(0, 50).map((event) => event.id),
      });
      result.projects += 1;
    }

    // 3. Repeated operation workflow mining.
    const operations = timeline.filter((event) => event.sourceKey === "aervox.operation").sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    const operationCounts = new Map<string, number>();
    for (const operation of operations) operationCounts.set(operation.eventType, (operationCounts.get(operation.eventType) ?? 0) + 1);
    for (const [eventType, count] of operationCounts) {
      if (count < 3) continue;
      await ctx.intelligenceRepo.upsertWorkflow(localCtx, {
        id: id("workflow", eventType), revisionId: profile.id, name: `Repeat ${eventType}`,
        description: `Observed ${count} times`, state: count >= 5 ? "ready" : "candidate",
        trigger: {eventType}, steps: [{eventType}], evidenceCount: count, successCount: 0, failureCount: 0,
        lastObservedAt: operations.filter((item) => item.eventType === eventType).at(-1)?.occurredAt ?? null,
      });
      result.workflows += 1;
    }

    // 6. Profile conflict detection and correction queue.
    const claimsBySubject = new Map<string, typeof claims>();
    const pendingConflicts: Array<{
      id: string;
      revisionId: string;
      primaryClaimId: string;
      conflictingClaimId: string;
      reason: string;
    }> = [];
    for (const claim of claims.filter((item) => item.state !== "rejected")) {
      const list = claimsBySubject.get(claim.subjectKey) ?? [];
      list.push(claim);
      claimsBySubject.set(claim.subjectKey, list);
    }
    for (const claimSet of claimsBySubject.values()) {
      for (let index = 0; index < claimSet.length; index += 1) {
        for (let next = index + 1; next < claimSet.length; next += 1) {
          const left = claimSet[index]!;
          const right = claimSet[next]!;
          if (left.content === right.content) continue;
          const conflictKey = `${left.id}:${right.id}`;
          pendingConflicts.push({
            id: id("conflict", conflictKey), revisionId: profile.id,
            primaryClaimId: left.id, conflictingClaimId: right.id,
            reason: `Conflicting claims for ${left.subjectKey}`,
          });
        }
      }
    }
    result.conflicts += await ctx.intelligenceRepo.createClaimConflicts(localCtx, pendingConflicts);

    // 10. Relationship context from communication observations.
    const communications = timeline.filter((event) => event.sourceKey === "external.communication");
    const communicationsBySubject = new Map<string, typeof communications>();
    for (const event of communications) {
      const events = communicationsBySubject.get(event.subjectKey) ?? [];
      events.push(event);
      communicationsBySubject.set(event.subjectKey, events);
    }
    for (const [subjectKey, events] of communicationsBySubject) {
      await ctx.intelligenceRepo.upsertRelationship(localCtx, {
        id: id("relationship", subjectKey), revisionId: profile.id, relationshipType: "contact",
        displayName: subjectKey, notes: `Observed ${events.length} communication events`,
        confidence: Math.min(95, 40 + events.length * 10), lastInteractionAt: events[0]?.occurredAt,
        sourceGrantIds: events.flatMap((event) => event.sourceGrantId ? [event.sourceGrantId] : []),
      });
      result.relationships += 1;
    }

    // 11. Real-time scene model from latest app/screen/browser events.
    const sceneEvents = timeline.filter((event) => ["device.app_activity", "device.screen_capture", "device.browser_activity"].includes(event.sourceKey)).slice(0, 20);
    if (sceneEvents.length > 0) {
      const checksum = hash(sceneEvents.map((event) => event.checksum).join(":"));
      await ctx.intelligenceRepo.createScene(localCtx, {
        id: id("scene", checksum), revisionId: profile.id, sceneType: "device_context",
        applicationId: sceneEvents.find((event) => event.sourceKey === "device.app_activity")?.subjectKey ?? null,
        payload: {events: sceneEvents.map((event) => ({id: event.id, type: event.eventType, source: event.sourceKey}))},
        checksum, capturedAt: sceneEvents[0]!.occurredAt,
      });
      result.scenes += 1;
    }

    // 8. Attention/fatigue model over the last hour.
    const hourStart = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    const recent = timeline.filter((event) => event.occurredAt >= hourStart);
    const switches = recent.reduce((count, event, index) => index > 0 && recent[index - 1]?.subjectKey !== event.subjectKey ? count + 1 : count, 0);
    const errorSignals = recent.filter((event) => /failed|error|denied/.test(event.eventType)).length;
    const lowSleepPenalty = sleepMinutes !== undefined && sleepMinutes < 360 ? 20 : 0;
    const lowActivityPenalty = dailySteps !== undefined && dailySteps < 1_500 ? 8 : 0;
    const focusScore = Math.max(0, Math.min(100, 85 - switches * 5 - errorSignals * 8 - lowSleepPenalty));
    const fatigueScore = Math.max(0, Math.min(100,
      20 + switches * 6 + errorSignals * 10 + Math.max(0, recent.length - 30) + lowSleepPenalty + lowActivityPenalty,
    ));
    await ctx.intelligenceRepo.createAttentionState(localCtx, {
      id: id("attention", `${profile.id}:${now.toISOString().slice(0, 13)}`), revisionId: profile.id,
      windowStart: hourStart, windowEnd: now.toISOString(), focusScore, fatigueScore,
      contextSwitches: switches, errorSignals,
      recommendation: fatigueScore >= 70 ? "Pause high-load work and recover" : focusScore >= 70 ? "Protect the current focus block" : "Choose one next task",
      evidence: [...recent.slice(0, 50).map((event) => event.id), ...healthSamples.map((item) => item.id)],
    }).catch(() => undefined);
    result.attention += 1;

    // 5. Action outcome verification.
    const verifications = await ctx.intelligenceRepo.listActionVerifications(localCtx, undefined, 500);
    const verifiedActions = new Set(verifications.map((item) => item.actionId));
    for (const action of actions.filter((item) => ["executed", "failed"].includes(item.state) && !verifiedActions.has(item.id))) {
      await ctx.intelligenceRepo.upsertActionVerification(localCtx, {
        id: id("verification", action.id), actionId: action.id,
        expected: {state: "executed"}, observed: {state: action.state, outcome: action.outcome},
        status: action.state === "executed" ? "verified" : "failed", attemptCount: 1,
        verifiedAt: now.toISOString(), error: action.error,
      });
      result.verifications += 1;
    }

    // 9. Behaviour drift against declared project activity.
    const projects = await ctx.intelligenceRepo.listProjects(localCtx, "active", 200);
    let driftCount = 0;
    let maxDriftSeverity = 0;
    for (const project of projects) {
      const last = project.lastActivityAt ? Date.parse(project.lastActivityAt) : 0;
      const inactiveDays = Math.floor((now.getTime() - last) / DAY_MS);
      if (inactiveDays < 3) continue;
      const severity = Math.min(100, 40 + inactiveDays * 10);
      maxDriftSeverity = Math.max(maxDriftSeverity, severity);
      await ctx.intelligenceRepo.createDriftSignal(localCtx, {
        id: id("drift", `${project.id}:${localDate}`), revisionId: profile.id,
        signalType: "project_stalled", projectId: project.id, expected: {activeWithinDays: 2},
        actual: {inactiveDays}, severity,
        explanation: `${project.title} has had no observed activity for ${inactiveDays} days`,
      }).catch(() => undefined);
      result.drift += 1;
      driftCount += 1;
    }

    // 7. Proactive preparation for near-term commitments.
    const dueBefore = new Date(now.getTime() + DAY_MS).toISOString();
    const commitments = await ctx.intelligenceRepo.listCommitments(localCtx, {status: "open", dueBefore, limit: 200});
    for (const commitment of commitments) {
      const project = projects.find((item) => item.id === commitment.projectId);
      await ctx.intelligenceRepo.createPreparation(localCtx, {
        id: id("preparation", `${commitment.id}:${localDate}`), revisionId: profile.id,
        projectId: commitment.projectId, commitmentId: commitment.id,
        title: `Prepare: ${commitment.content}`, bundle: {
          commitment, project, timeline: project ? timeline.filter((event) => event.projectId === project.id).slice(0, 20) : [],
        },
        expiresAt: commitment.dueAt,
      }).catch(() => undefined);
      result.preparations += 1;
    }

    const idleSamples = (await ctx.profileRepo.listObservations(localCtx, {
      revisionId: profile.id,
      sourceKey: "system.idle_state",
      limit: 200,
    }))
      .map((item) => {
        const raw = (item.payload as {idleSeconds?: unknown} | null)?.idleSeconds;
        return {
          observedAt: item.observedAt,
          idleSeconds: typeof raw === "number" ? raw : Number.NaN,
          captureId: item.id,
        };
      })
      .filter((item) => Number.isFinite(item.idleSeconds))
      .sort((left, right) => left.observedAt.localeCompare(right.observedAt));

    let situationSnapshot: SituationModelV1 | null = null;
    if (ctx.proactiveFeatureFlags?.has("situation_projection")) {
      if (!ctx.situationRepo) {
        throw new Error("situation_projection requires SqliteProactiveSituationRepository");
      }
      const [attentionStates, drifts, scenes, connections] = await Promise.all([
        ctx.intelligenceRepo.listAttentionStates(localCtx, 1),
        ctx.intelligenceRepo.listDriftSignals(localCtx, "open", 32),
        ctx.intelligenceRepo.listScenes(localCtx, 8),
        ctx.intelligenceRepo.listConnections(localCtx, undefined, 500),
      ]);
      const attention = attentionStates[0] as {
        windowStart: string;
        windowEnd: string;
        focusScore: number;
        fatigueScore: number;
        recommendation?: string | null;
        updatedAt?: string;
      } | undefined;
      const projection = await projectLegacySituationShadow(ctx.situationRepo, localCtx, {
        revisionId: profile.id,
        now,
        idleSamples,
        focus: attention ?? null,
        health: {
          sleepMinutes,
          dailySteps,
          localDate,
          observedAt: healthSamples.map((item) => item.observedAt).sort().at(-1),
        },
        commitments,
        drifts: drifts as Array<{signalType: string; severity: number; detectedAt: string}>,
        scenes: scenes as Array<{sceneType: string; applicationId?: string | null; capturedAt: string}>,
        connections,
        ...(projectionEvents.length > 0 ? {
          eventWatermark: {
            lastEventSequence: projectionEvents.at(-1)!.sequence,
            sourceEpochs: Object.fromEntries(projectionEvents.map((event) => [event.source, event.activationEpoch])),
          },
        } : {}),
      });
      situationSnapshot = projection.snapshot;
      result.projections += 1;
      result.parityMismatches += compareBuiltInRuleParity({
        commitment_due: commitments.length > 0,
        fatigue_high: fatigueScore >= 70,
        drift_high: driftCount > 0,
        health_sleep_low: sleepMinutes !== undefined && sleepMinutes < 360,
      }, projection.snapshot).length;
      const projectionMax = projectionEvents.at(-1)?.sequence;
      if (projectionMax !== undefined && ctx.perceptionRepo) {
        await ctx.perceptionRepo.ack(localCtx, "situation-projector-v1", projectionMax);
      }
    }

    // 4. Context-aware triggers（CR-032 插件化调度：物化 → 求值 → 全局裁决 → 主动回合）
    const declarations = ctx.extensionRepo ? await loadPluginDeclarations(ctx.extensionRepo) : [];
    if (ctx.extensionRepo) {
      const materialization = await materializePluginTriggerRules({
        intelligenceRepo: ctx.intelligenceRepo, ctx: localCtx, revisionId: profile.id, declarations, now,
      });
      result.materializedRules += materialization.materialized;
    }

    const builtInRules = [
      {id: "commitment_due", name: "Upcoming commitment", triggerType: "commitment_due", condition: {hours: 24}},
      {id: "fatigue_high", name: "High fatigue", triggerType: "fatigue_high", condition: {score: 70}},
      {id: "drift_high", name: "Plan drift", triggerType: "drift_high", condition: {severity: 60}},
      {id: "health_sleep_low", name: "Low sleep context", triggerType: "health_sleep_low", condition: {minutes: 360}},
    ];
    for (const rule of builtInRules) {
      await ctx.intelligenceRepo.upsertTriggerRule(localCtx, {
        id: `rule_${profile.id}_${rule.id}`, revisionId: profile.id, name: rule.name,
        triggerType: rule.triggerType,
        condition: {
          legacy: rule.condition,
          dslVersion: "proactive_dsl_v1",
          dsl: BUILTIN_SITUATION_RULES[rule.id],
        },
        action: {kind: "notify"}, enabled: true,
        cooldownSeconds: 6 * 3600, quietHours: {start: "22:00", end: "07:00"},
        // undefined：保留裁决器写回的冷却起点（此前每周期清零导致 cooldown 永不生效）
        lastTriggeredAt: undefined,
      });
    }

    const existingTriggerIds = new Set((await ctx.intelligenceRepo.listTriggerEvents(localCtx, 500)).map((event) => event.id));
    const windowStart = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    let dispatchedInWindow = (await ctx.intelligenceRepo.listTriggerEventsSince(localCtx, windowStart, 500))
      .filter((event) => event.decision === "dispatch").length;

    const signals = {
      now,
      fatigueScore,
      driftSeverity: maxDriftSeverity > 0 ? maxDriftSeverity : undefined,
      sleepMinutes,
      dueCommitments: commitments.map((item) => ({id: item.id, content: item.content, dueAt: item.dueAt})),
      idleSamples,
    };

    // 候选集：E2 开启时优先读数据化 DSL；无 DSL 的存量插件保留 CR-032 兼容求值。
    const candidates: Array<{rule: IntelligenceTriggerRule; evaluation: ReturnType<typeof evaluateTriggerRule>}> = [];
    for (const rule of await ctx.intelligenceRepo.listTriggerRules(localCtx, true, 500)) {
      if (ctx.proactiveFeatureFlags?.has("proactive_dsl")) {
        if (!situationSnapshot) throw new Error("proactive_dsl requires an available SituationModel snapshot");
        const condition = (rule.condition ?? {}) as Record<string, unknown>;
        const expression = condition.dsl;
        if (expression !== undefined) {
          const check = staticCheckDsl(expression);
          const evaluated = check.ok
            ? evaluateDslExpression(expression, situationSnapshot, condition.quotas as never)
            : {hit: false, reason: check.reason ?? "DSL static validation failed"};
          candidates.push({
            rule,
            evaluation: {
              hit: evaluated.hit,
              cause: {
                situationRevisionId: situationSnapshot.revisionId,
                situationSequence: situationSnapshot.watermark.lastEventSequence,
                ruleHash: check.hash ?? null,
              },
              reason: evaluated.hit
                ? `SituationModel matched DSL rule ${rule.name}`
                : evaluated.reason ?? `SituationModel did not match DSL rule ${rule.name}`,
            },
          });
          continue;
        }
      }
      if (rule.pluginId) {
        candidates.push({rule, evaluation: evaluateTriggerRule(rule, signals)});
        continue;
      }
      // 内置规则候选（行为保持：逐类型条件比对）
      const builtInHit =
        (rule.triggerType === "commitment_due" && commitments.length > 0) ||
        (rule.triggerType === "fatigue_high" && fatigueScore >= 70) ||
        (rule.triggerType === "drift_high" && driftCount > 0) ||
        (rule.triggerType === "health_sleep_low" && sleepMinutes !== undefined && sleepMinutes < 360);
      if (!builtInHit) continue;
      const cause =
        rule.triggerType === "commitment_due" ? {count: commitments.length}
        : rule.triggerType === "fatigue_high" ? {fatigueScore}
        : rule.triggerType === "drift_high" ? {count: driftCount}
        : {sleepMinutes};
      candidates.push({
        rule,
        evaluation: {
          hit: true, cause,
          reason:
            rule.triggerType === "commitment_due" ? "Upcoming commitment due within 24h"
            : rule.triggerType === "fatigue_high" ? "High context switching or errors"
            : rule.triggerType === "drift_high" ? "Project activity differs from plan"
            : "Recent sleep duration is below the configured recovery threshold",
        },
      });
    }

    for (const {rule, evaluation} of candidates) {
      if (!evaluation.hit) {
        // 未命中不落事件（与既有行为一致：条件未满足即静默）
        continue;
      }
      const arbitrationInput = {
        now,
        lastTriggeredAt: rule.lastTriggeredAt ?? null,
        cooldownSeconds: rule.pluginId ? Math.max(rule.cooldownSeconds, MIN_PLUGIN_COOLDOWN_SECONDS) : rule.cooldownSeconds,
        quietHoursPolicy: rule.pluginId
          ? (((rule.quietHours as {policy?: string} | null)?.policy === "bypass" ? "bypass" : "respect_global") as "bypass" | "respect_global")
          : "respect_global",
        quietHours: null,
        globalQuietHours: ctx.globalQuietHours ?? DEFAULT_GLOBAL_QUIET_HOURS,
        authorized: !rule.pluginId || isDeclarationAuthorized(declarations, rule.pluginId),
        dispatchedInWindow,
        maxDispatchesPerHour: ctx.maxDispatchesPerHour ?? DEFAULT_MAX_DISPATCHES_PER_HOUR,
      } as const;
      const staticVerdict = arbitrate(arbitrationInput);
      let decision: string = staticVerdict.decision;
      let decisionReason = staticVerdict.reason;
      let budgetReceipt: ProactiveReceipt | null = null;
      let reservedBudgets: {
        subjectId: string;
        globalVersion: number;
        pluginVersion: number;
      } | null = null;
      let actionDispatched = false;

      if (ctx.proactiveFeatureFlags?.has("attention_budget")) {
        if (!ctx.budgetRepo) throw new Error("attention_budget requires SqliteProactiveBudgetRepository");
        const subjectId = rule.pluginId ?? "builtin";
        const [globalRow, pluginRow] = await Promise.all([
          ctx.budgetRepo.getOrInitBudget(localCtx, "global", null),
          ctx.budgetRepo.getOrInitBudget(localCtx, "plugin", subjectId),
        ]);
        const dsl = ((rule.condition ?? {}) as Record<string, unknown>).dsl;
        const ruleVersion = dsl === undefined ? "legacy-trigger-v1" : `proactive_dsl_v1:${canonicalDslHash(dsl)}`;
        const actionId = id("pact", `${profile.id}:${rule.id}:${now.toISOString()}`);
        const gate = arbitrateWithBudget({
          ...arbitrationInput,
          budget: budgetState(pluginRow, rule.pluginId ?? null),
          globalBudget: budgetState(globalRow, null),
          budgetPolicy: {advisory: false},
          actionId,
          receiptPluginId: rule.pluginId ?? null,
          ruleId: rule.id,
          ruleVersion,
          evidenceDigest: `sha256:${hash(JSON.stringify(evaluation.cause))}`,
          receiptId: id("receipt", `${profile.id}:${rule.id}:${now.toISOString()}`),
          idempotencyKey: `budget:${profile.id}:${rule.id}:${now.toISOString()}`,
        });
        decision = gate.shouldDispatch
          ? "dispatch"
          : gate.staticVerdict.decision !== "dispatch"
            ? gate.staticVerdict.decision
            : "suppressed_budget";
        decisionReason = gate.reason;
        budgetReceipt = gate.receipt;

        if (gate.shouldDispatch) {
          const reserved = await ctx.budgetRepo.reserveBudgetPair(localCtx, subjectId, {
            globalVersion: globalRow.reserveVersion,
            pluginVersion: pluginRow.reserveVersion,
          }, DEFAULT_BUDGET_POLICY.reserveCost);
          if (!reserved.ok || !reserved.globalBudget || !reserved.pluginBudget) {
            decision = "suppressed_budget";
            decisionReason = reserved.reason ?? "atomic budget reservation failed";
            budgetReceipt = {
              ...gate.receipt,
              decision: "suppressed_budget",
              suppressionReason: decisionReason,
              budgetAfter: reserved.pluginBudget?.budgetUnits ?? pluginRow.budgetUnits,
              globalBudgetAfter: reserved.globalBudget?.budgetUnits ?? globalRow.budgetUnits,
            };
          } else {
            reservedBudgets = {
              subjectId,
              globalVersion: reserved.globalBudget.reserveVersion,
              pluginVersion: reserved.pluginBudget.reserveVersion,
            };
            budgetReceipt = {
              ...gate.receipt,
              budgetAfter: reserved.pluginBudget.budgetUnits,
              globalBudgetAfter: reserved.globalBudget.budgetUnits,
            };
          }
        }
      }

      if (decision !== "dispatch") {
        // 抑制决策按 (规则, 决策, 日) 去重落事件，避免逐节拍刷屏
        const suppressedEventId = id("trigger", `${profile.id}:${rule.id}:${decision}:${localDate}`);
        if (!existingTriggerIds.has(suppressedEventId)) {
          existingTriggerIds.add(suppressedEventId);
          await ctx.intelligenceRepo.recordTriggerEvent(localCtx, {
            id: suppressedEventId, revisionId: profile.id, ruleId: rule.id,
            triggerType: rule.triggerType, cause: evaluation.cause, decision, reason: decisionReason,
          });
          if (budgetReceipt && ctx.budgetRepo) {
            await ctx.budgetRepo.saveReceipt(localCtx, {
              ...budgetReceipt,
              id: id("receipt", suppressedEventId),
              auditRef: suppressedEventId,
              idempotencyKey: `receipt:${suppressedEventId}`,
            });
            result.budgetReceipts += 1;
          }
        }
        result.triggers += 1;
        continue;
      }

      const dispatchEventId = id("trigger", `${profile.id}:${rule.id}:${now.toISOString()}`);
      existingTriggerIds.add(dispatchEventId);
      try {
        const dispatched = await dispatchProactiveTurn(ctx, localCtx, profile, rule, evaluation, declarations, now);
        actionDispatched = true;
        await ctx.intelligenceRepo.recordTriggerEvent(localCtx, {
          id: dispatchEventId, revisionId: profile.id, ruleId: rule.id,
          triggerType: rule.triggerType, cause: evaluation.cause, decision: "dispatch", reason: evaluation.reason,
          actionId: dispatched.actionId,
        });
        if (budgetReceipt && ctx.budgetRepo) {
          await ctx.budgetRepo.saveReceipt(localCtx, {
            ...budgetReceipt,
            auditRef: dispatchEventId,
            idempotencyKey: `receipt:${dispatchEventId}`,
          });
          result.budgetReceipts += 1;
        }
        await ctx.intelligenceRepo.updateTriggerRuleLastTriggeredAt(localCtx, rule.id, now.toISOString());
        dispatchedInWindow += 1;
        result.dispatches += 1;
        result.triggers += 1;
        if (ctx.platformRepo) {
          await ctx.platformRepo.createNotification(localCtx, {
            id: id("notification", dispatchEventId), type: `proactive.${rule.triggerType}`,
            scheduledAt: now.toISOString(), channel: "in_app",
            payload: {
              kind: "plugin_dispatch", pluginId: rule.pluginId ?? "builtin", ruleId: rule.id,
              title: rule.name, triggerType: rule.triggerType,
              message: dispatched.message, source: dispatched.source, presentation: dispatched.presentation,
              occurredAt: now.toISOString(),
            },
          }).catch(() => undefined);
        }
      } catch (error) {
        if (reservedBudgets && ctx.budgetRepo && !actionDispatched) {
          const refunded = await ctx.budgetRepo.refundBudgetPair(localCtx, reservedBudgets.subjectId, {
            globalVersion: reservedBudgets.globalVersion,
            pluginVersion: reservedBudgets.pluginVersion,
          }, DEFAULT_BUDGET_POLICY.reserveCost);
          if (budgetReceipt && refunded.globalBudget && refunded.pluginBudget) {
            budgetReceipt = {
              ...budgetReceipt,
              suppressionReason: "dispatch failed; atomic budget reservation refunded",
              budgetAfter: refunded.pluginBudget.budgetUnits,
              globalBudgetAfter: refunded.globalBudget.budgetUnits,
            };
          }
        }
        // 派发失败（如 vault action.local 授权缺失）按日去重记录，冷却起点不推进以便重试
        const failedEventId = id("trigger", `${profile.id}:${rule.id}:failed_dispatch:${localDate}`);
        if (!existingTriggerIds.has(failedEventId)) {
          existingTriggerIds.add(failedEventId);
          await ctx.intelligenceRepo.recordTriggerEvent(localCtx, {
            id: failedEventId, revisionId: profile.id, ruleId: rule.id,
            triggerType: rule.triggerType, cause: evaluation.cause, decision: "failed_dispatch",
            reason: error instanceof Error ? error.message : String(error),
          });
          if (budgetReceipt && ctx.budgetRepo) {
            await ctx.budgetRepo.saveReceipt(localCtx, {
              ...budgetReceipt,
              id: id("receipt", failedEventId),
              auditRef: failedEventId,
              idempotencyKey: `receipt:${failedEventId}`,
            });
            result.budgetReceipts += 1;
          }
        }
        result.triggers += 1;
      }
    }

    // 12. Automatic daily review.
    const dayTimeline = timeline.filter((event) => event.occurredAt >= dayStart && event.occurredAt < dayEnd);
    await ctx.intelligenceRepo.upsertReview(localCtx, {
      id: id("review", `${profile.id}:${localDate}`), revisionId: profile.id, periodType: "daily",
      periodStart: localDate, periodEnd: localDate,
      summary: `${dayTimeline.length} timeline events, ${projects.length} active projects, ${commitments.length} near-term commitments`,
      metrics: {
        timelineEvents: dayTimeline.length, activeProjects: projects.length, dueCommitments: commitments.length,
        focusScore, fatigueScore, sleepMinutes: sleepMinutes ?? null, dailySteps: dailySteps ?? null,
      },
      recommendations: [fatigueScore >= 70 ? "Reduce cognitive load" : "Protect focus", commitments.length > 0 ? "Review upcoming commitments" : "No urgent commitment"],
    });
    result.reviews += 1;

    const week = localWeekRange(now);
    const weekTimeline = timeline.filter((event) => event.occurredAt >= week.startIso && event.occurredAt < week.endIso);
    const completedActions = actions.filter((action) => action.state === "executed" && action.createdAt >= week.startIso && action.createdAt < week.endIso);
    await ctx.intelligenceRepo.upsertReview(localCtx, {
      id: id("review_week", `${profile.id}:${week.label.start}`), revisionId: profile.id, periodType: "weekly",
      periodStart: week.label.start, periodEnd: week.label.end,
      summary: `${weekTimeline.length} timeline events and ${completedActions.length} completed proactive actions this week`,
      metrics: {
        timelineEvents: weekTimeline.length,
        completedActions: completedActions.length,
        activeProjects: projects.length,
        openConflicts: await ctx.intelligenceRepo.countClaimConflicts(localCtx, "open", profile.id),
      },
      recommendations: [
        driftCount > 0 ? "Reconfirm stalled project priorities" : "Keep current project cadence",
        "Review learned workflows before enabling automatic execution",
      ],
    });
    result.reviews += 1;
  }
  return result;
}
