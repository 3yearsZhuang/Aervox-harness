import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  createInMemoryDatabase,
  SqliteLearningRepository,
  type AervoxDatabase,
} from "@aervox/repositories";
import { buildApp } from "./app-fixture.js";
import type { FastifyInstance } from "fastify";
import type { Client } from "@libsql/client";

const headers = {
  "x-workspace-id": "ws_it",
  "x-user-id": "usr_it",
} as const;

const turnPayload = {
  message: { content: "hello", contentType: "text" },
  clientVersion: "it-test",
  references: [],
};

describe("API 集成测试：用户侧域路由", () => {
  let app: FastifyInstance;
  let db: AervoxDatabase;
  let client: Client;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    const res = await createInMemoryDatabase();
    db = res.db;
    client = res.client;
    cleanup = res.cleanup;
    const built = await buildApp({ db, client });
    app = built.app;
    await app.ready();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await app.close();
    await cleanup();
  });

  it("学习目标：创建 + 列表 + 本地上下文共享", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers,
      payload: { topic: "三角函数", level: "intermediate", availableMinutes: 20 },
    });
    expect(create.statusCode).toBe(201);
    expect(create.json().topic).toBe("三角函数");

    const list = await app.inject({ method: "GET", url: "/v1/learning/goals", headers });
    expect(list.json().items).toHaveLength(1);

    const otherList = await app.inject({
      method: "GET",
      url: "/v1/learning/goals",
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(otherList.json().items).toHaveLength(1);
  });

  it("学习目标：拒绝空主题和非法可用时长", async () => {
    const emptyTopic = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers,
      payload: { topic: "   ", availableMinutes: 20 },
    });
    expect(emptyTopic.statusCode).toBe(400);

    const invalidMinutes = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers,
      payload: { topic: "三角函数", availableMinutes: 0 },
    });
    expect(invalidMinutes.statusCode).toBe(400);

    const negativeMinutes = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers,
      payload: { topic: "三角函数", availableMinutes: -10 },
    });
    expect(negativeMinutes.statusCode).toBe(400);

    const fractionalMinutes = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers,
      payload: { topic: "三角函数", availableMinutes: 1.5 },
    });
    expect(fractionalMinutes.statusCode).toBe(400);
  });

  it("学习目标：幂等创建、更新状态与软归档", async () => {
    const idempotencyHeaders = { ...headers, "idempotency-key": "goal_idem_1" };
    const payload = { topic: "线性代数", level: "beginner", availableMinutes: 30 };
    const first = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers: idempotencyHeaders,
      payload,
    });
    expect(first.statusCode).toBe(201);
    const goalId = first.json().id as string;

    const retried = await app.inject({
      method: "POST",
      url: "/v1/learning/goals",
      headers: idempotencyHeaders,
      payload,
    });
    expect(retried.statusCode).toBe(200);
    expect(retried.json().id).toBe(goalId);

    const updated = await app.inject({
      method: "PATCH",
      url: `/v1/learning/goals/${goalId}`,
      headers,
      payload: { topic: "线性代数基础", availableMinutes: 45, status: "paused" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      id: goalId,
      topic: "线性代数基础",
      availableMinutes: 45,
      status: "paused",
    });

    const invalidUpdate = await app.inject({
      method: "PATCH",
      url: `/v1/learning/goals/${goalId}`,
      headers,
      payload: { availableMinutes: 0 },
    });
    expect(invalidUpdate.statusCode).toBe(400);

    const archived = await app.inject({
      method: "DELETE",
      url: `/v1/learning/goals/${goalId}`,
      headers,
    });
    expect(archived.statusCode).toBe(204);

    const activeGoals = await app.inject({ method: "GET", url: "/v1/learning/goals", headers });
    expect(activeGoals.json().items).toHaveLength(0);
    const allGoals = await app.inject({
      method: "GET",
      url: "/v1/learning/goals?includeArchived=true",
      headers,
    });
    expect(allGoals.json().items).toMatchObject([{ id: goalId, status: "archived" }]);
    const detail = await app.inject({ method: "GET", url: `/v1/learning/goals/${goalId}`, headers });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().status).toBe("archived");

    const otherTenant = await app.inject({
      method: "PATCH",
      url: `/v1/learning/goals/${goalId}`,
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
      payload: { status: "active" },
    });
    expect(otherTenant.statusCode).toBe(404);
  });

  it("题目与作答：创建题目 → 提交作答 → 查询作答列表", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_trig", concept: "正弦" });
    const q = await app.inject({
      method: "POST",
      url: "/v1/questions",
      headers,
      payload: { prompt: "sin(30°)=?", answerSpec: { answer: "1/2" }, knowledgeId: "ki_trig" },
    });
    expect(q.statusCode).toBe(201);
    const questionId = q.json().id as string;

    const attempt = await app.inject({
      method: "POST",
      url: `/v1/questions/${questionId}/attempts`,
      headers,
      payload: { sessionId: "ses_1", answer: "1/2", judgement: "correct" },
    });
    expect(attempt.statusCode).toBe(201);
    expect(attempt.json().nextStep).toBe("continue");

    const list = await app.inject({
      method: "GET",
      url: `/v1/questions/${questionId}/attempts`,
      headers,
    });
    expect(list.json().items).toHaveLength(1);
    expect(list.json().items[0].judgement).toBe("correct");

    const knowledge = await app.inject({ method: "GET", url: "/v1/knowledge-items/ki_trig", headers });
    expect(knowledge.json()).toMatchObject({ correctCount: 1, wrongCount: 0, correctStreak: 1, mastery: 0.1 });

    const reviews = await app.inject({
      method: "GET",
      url: "/v1/review-items?dueBefore=2100-01-01T00:00:00.000Z",
      headers,
    });
    expect(reviews.json().items).toHaveLength(1);
    expect(reviews.json().items[0]).toMatchObject({ knowledgeId: "ki_trig", intervalDays: 2 });
  });

  it("作答：幂等重试只记录一次", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_idem", concept: "余弦" });
    const question = await app.inject({
      method: "POST",
      url: "/v1/questions",
      headers,
      payload: { prompt: "cos(0)=?", answerSpec: { answer: "1" }, knowledgeId: "ki_idem" },
    });
    const questionId = question.json().id as string;
    const attemptHeaders = { ...headers, "idempotency-key": "attempt_idem_1" };
    const payload = { sessionId: "ses_2", answer: "1", judgement: "correct" };

    expect(
      (await app.inject({ method: "POST", url: `/v1/questions/${questionId}/attempts`, headers: attemptHeaders, payload })).statusCode,
    ).toBe(201);
    expect(
      (await app.inject({ method: "POST", url: `/v1/questions/${questionId}/attempts`, headers: attemptHeaders, payload })).statusCode,
    ).toBe(200);
    const duplicate = await app.inject({
      method: "POST",
      url: `/v1/questions/${questionId}/attempts`,
      headers: attemptHeaders,
      payload,
    });
    expect(duplicate.json().nextStep).toBe("continue");

    const attempts = await app.inject({ method: "GET", url: `/v1/questions/${questionId}/attempts`, headers });
    expect(attempts.json().items).toHaveLength(1);

    const otherQuestion = await app.inject({
      method: "POST",
      url: "/v1/questions",
      headers,
      payload: { prompt: "tan(45°)=?", answerSpec: { answer: "1" } },
    });
    const otherQuestionId = otherQuestion.json().id as string;
    const crossKey = await app.inject({
      method: "POST",
      url: `/v1/questions/${otherQuestionId}/attempts`,
      headers: attemptHeaders,
      payload: { sessionId: "ses_2", answer: "1", judgement: "correct" },
    });
    expect(crossKey.statusCode).toBe(201);
    const otherAttempts = await app.inject({
      method: "GET",
      url: `/v1/questions/${otherQuestionId}/attempts`,
      headers,
    });
    expect(otherAttempts.json().items).toHaveLength(1);

    const knowledge = await app.inject({ method: "GET", url: "/v1/knowledge-items/ki_idem", headers });
    expect(knowledge.json()).toMatchObject({ correctCount: 1, wrongCount: 0, correctStreak: 1, mastery: 0.1 });
  });

  it("作答：服务端根据标准答案判定，无法判定时不更新掌握度", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_judge", concept: "单位圆" });
    const deterministicQuestion = await app.inject({
      method: "POST",
      url: "/v1/questions",
      headers,
      payload: { prompt: "cos(0)=?", answerSpec: { answer: "1" }, knowledgeId: "ki_judge" },
    });
    const deterministicId = deterministicQuestion.json().id as string;
    const correct = await app.inject({
      method: "POST",
      url: `/v1/questions/${deterministicId}/attempts`,
      headers,
      payload: { sessionId: "ses_judge", answer: " 1 ", judgement: "incorrect" },
    });
    expect(correct.json().judgement).toBe("correct");

    const unverifiableQuestion = await app.inject({
      method: "POST",
      url: "/v1/questions",
      headers,
      payload: { prompt: "解释余弦定理", answerSpec: {}, knowledgeId: "ki_judge" },
    });
    const unverifiableId = unverifiableQuestion.json().id as string;
    const unverifiable = await app.inject({
      method: "POST",
      url: `/v1/questions/${unverifiableId}/attempts`,
      headers,
      payload: { sessionId: "ses_judge", answer: "一种解释" },
    });
    expect(unverifiable.json().judgement).toBe("unverifiable");
    expect(unverifiable.json().nextStep).toBe("await_review");

    const blank = await app.inject({
      method: "POST", url: "/v1/questions", headers,
      payload: { prompt: "缺少参考答案", answerSpec: { answer: "  " }, knowledgeId: "ki_judge" },
    });
    const pending = await app.inject({
      method: "POST", url: `/v1/questions/${blank.json().id}/attempts`, headers,
      payload: { sessionId: "ses_judge", answer: "1" },
    });
    expect(pending.json()).toMatchObject({ judgement: "unverifiable", nextStep: "await_review" });

    const knowledge = await app.inject({ method: "GET", url: "/v1/knowledge-items/ki_judge", headers });
    expect(knowledge.json()).toMatchObject({ correctCount: 1, wrongCount: 0, correctStreak: 1, mastery: 0.1 });
  });

  it("练习题组：默认返回 3 题，并限制题目数量", async () => {
    for (const prompt of ["题目一", "题目二", "题目三", "题目四"]) {
      const question = await app.inject({
        method: "POST",
        url: "/v1/questions",
        headers,
        payload: { prompt, answerSpec: { answer: "ok" } },
      });
      expect(question.statusCode).toBe(201);
    }

    const group = await app.inject({ method: "GET", url: "/v1/practice/questions", headers });
    expect(group.statusCode).toBe(200);
    expect(group.json().items).toHaveLength(3);

    const fourQuestions = await app.inject({ method: "GET", url: "/v1/practice/questions?count=4", headers });
    expect(fourQuestions.json().items).toHaveLength(4);

    const invalidCount = await app.inject({ method: "GET", url: "/v1/practice/questions?count=2", headers });
    expect(invalidCount.statusCode).toBe(400);

    const otherTenant = await app.inject({
      method: "GET",
      url: "/v1/practice/questions",
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(otherTenant.json().items).toHaveLength(3);
  });

  it("练习会话：启动、逐题作答、提前结束后汇总结果", async () => {
    for (const [prompt, answer] of [["1 + 1 = ?", "2"], ["2 + 2 = ?", "4"], ["3 + 3 = ?", "6"]]) {
      const question = await app.inject({
        method: "POST",
        url: "/v1/questions",
        headers,
        payload: { prompt, answerSpec: { answer } },
      });
      expect(question.statusCode).toBe(201);
    }

    const started = await app.inject({ method: "POST", url: "/v1/practice/sessions", headers, payload: { count: 3 } });
    expect(started.statusCode).toBe(201);
    expect(started.json().items).toHaveLength(3);
    const sessionId = started.json().sessionId as string;
    const firstQuestionId = started.json().items[0].id as string;
    const secondQuestionId = started.json().items[1].id as string;

    expect(
      (await app.inject({ method: "POST", url: `/v1/questions/${firstQuestionId}/attempts`, headers, payload: { sessionId, answer: "2" } })).statusCode,
    ).toBe(201);
    expect(
      (await app.inject({ method: "POST", url: `/v1/questions/${secondQuestionId}/attempts`, headers, payload: { sessionId, answer: "wrong" } })).statusCode,
    ).toBe(201);

    const report = await app.inject({ method: "POST", url: `/v1/practice/sessions/${sessionId}/complete`, headers });
    expect(report.statusCode).toBe(200);
    expect(report.json()).toMatchObject({
      sessionId,
      questionCount: 3,
      answeredCount: 2,
      remainingCount: 1,
      correctCount: 1,
      incorrectCount: 1,
      accuracy: 0.5,
      nextStep: "await_review",
    });

    const afterCompletion = await app.inject({
      method: "POST",
      url: `/v1/questions/${started.json().items[2].id}/attempts`,
      headers,
      payload: { sessionId, answer: "ok" },
    });
    expect(afterCompletion.statusCode).toBe(409);

    const foreignReport = await app.inject({
      method: "GET",
      url: `/v1/practice/sessions/${sessionId}/report`,
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(foreignReport.statusCode).toBe(200);
    expect(foreignReport.json().sessionId).toBe(sessionId);
  });

  it("复习项：到期列表（先经仓储创建到期项）", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_1", concept: "加法" });
    await learning.createReviewItem(tenant, { id: "ri_1", knowledgeId: "ki_1", dueAt: "2026-01-01T00:00:00.000Z" });

    const list = await app.inject({
      method: "GET",
      url: "/v1/review-items?dueBefore=2026-12-31T00:00:00.000Z",
      headers,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().items).toHaveLength(1);

    const summary = await app.inject({
      method: "GET",
      url: "/v1/review-items/summary?dueBefore=2026-12-31T00:00:00.000Z&timeZone=Asia%2FShanghai",
      headers,
    });
    expect(summary.json()).toMatchObject({ dueCount: 1, overdueCount: 1, dueTodayCount: 0, estimatedMinutes: 2, timeZone: "Asia/Shanghai" });
    expect(summary.json().items).toHaveLength(1);
    expect((await app.inject({
      method: "GET",
      url: "/v1/review-items/summary?timeZone=Mars%2FOlympus",
      headers,
    })).statusCode).toBe(400);
  });

  it("复习完成：原子更新知识点并创建下一条活动项", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, {
      id: "ki_review_complete",
      concept: "极限",
      correctCount: 2,
      wrongCount: 1,
      correctStreak: 1,
      mastery: 0.5,
    });
    await learning.createReviewItem(tenant, {
      id: "ri_complete",
      knowledgeId: "ki_review_complete",
      dueAt: "2026-01-01T00:00:00.000Z",
      intervalDays: 2,
      schedulerVersion: 1,
    });

    const complete = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_complete/complete",
      headers,
      payload: { isCorrect: true, timeZone: "America/New_York" },
    });
    expect(complete.statusCode).toBe(200);
    expect(complete.json()).toMatchObject({
      completed: { id: "ri_complete", status: "completed" },
      nextReview: { knowledgeId: "ki_review_complete", status: "active", intervalDays: 4, schedulerVersion: 2, timezoneSnapshot: "America/New_York" },
      knowledge: { correctCount: 3, wrongCount: 1, correctStreak: 2, mastery: 0.6 },
    });

    const retry = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_complete/complete",
      headers,
      payload: { isCorrect: true, timeZone: "America/New_York" },
    });
    expect(retry.statusCode).toBe(200);
    expect(retry.json()).toMatchObject({
      completed: { id: "ri_complete", status: "completed" },
      nextReview: { knowledgeId: "ki_review_complete", status: "active", intervalDays: 4, schedulerVersion: 2, timezoneSnapshot: "America/New_York" },
    });
    const conflictingRetry = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_complete/complete",
      headers,
      payload: { isCorrect: false },
    });
    expect(conflictingRetry.statusCode).toBe(409);

    const nextReviewId = complete.json().nextReview.id as string;
    const wrong = await app.inject({
      method: "POST",
      url: `/v1/review-items/${nextReviewId}/complete`,
      headers,
      payload: { isCorrect: false },
    });
    expect(wrong.statusCode).toBe(200);
    expect(wrong.json()).toMatchObject({
      nextReview: { status: "active", intervalDays: 1, schedulerVersion: 2, timezoneSnapshot: "America/New_York" },
      knowledge: { correctCount: 3, wrongCount: 2, correctStreak: 0, mastery: 0.5 },
    });

    const history = await app.inject({ method: "GET", url: "/v1/review-items/history?limit=5", headers });
    expect(history.statusCode).toBe(200);
    expect(history.json().items).toHaveLength(2);
    expect(history.json().items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "ri_complete", completionIsCorrect: true, nextReviewId }),
      expect.objectContaining({ id: nextReviewId, completionIsCorrect: false }),
    ]));

    const otherHistory = await app.inject({
      method: "GET",
      url: "/v1/review-items/history",
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(otherHistory.json().items).toHaveLength(2);
    expect((await app.inject({ method: "GET", url: "/v1/review-items/history?limit=0", headers })).statusCode).toBe(400);
    expect((await app.inject({
      method: "POST",
      url: `/v1/review-items/${wrong.json().nextReview.id as string}/complete`,
      headers,
      payload: { isCorrect: true, timeZone: "Mars/Olympus" },
    })).statusCode).toBe(400);
  });

  it("时区安全：完成逾期复习不重复创建活动项", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_overdue", concept: "逾期测试" });
    await learning.createReviewItem(tenant, {
      id: "ri_overdue",
      knowledgeId: "ki_overdue",
      dueAt: "2020-01-01T00:00:00.000Z",
      intervalDays: 1,
      schedulerVersion: 1,
      timezoneSnapshot: "UTC",
    });

    const complete = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_overdue/complete",
      headers,
      payload: { isCorrect: false, timeZone: "UTC" },
    });
    expect(complete.statusCode).toBe(200);
    expect(complete.json().completed).toMatchObject({ id: "ri_overdue", status: "completed" });
    expect(complete.json().nextReview).toMatchObject({ status: "active", knowledgeId: "ki_overdue" });

    const allActive = await learning.listDueReviewItems(tenant, "2099-12-31T00:00:00.000Z");
    const kiActive = allActive.filter((item) => item.knowledgeId === "ki_overdue");
    expect(kiActive).toHaveLength(1);
    expect(kiActive[0].id).toBe(complete.json().nextReview.id);
  });

  it("逾期复习从实际完成时间重新调度（非原到期时间）", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-15T10:00:00.000Z"));
    try {
      const learning = new SqliteLearningRepository(db);
      const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
      await learning.createKnowledgeItem(tenant, { id: "ki_rec", concept: "重算测试" });
      await learning.createReviewItem(tenant, {
        id: "ri_rec",
        knowledgeId: "ki_rec",
        dueAt: "2020-01-01T00:00:00.000Z",
        intervalDays: 1,
        schedulerVersion: 1,
      });

      const complete = await app.inject({
        method: "POST",
        url: "/v1/review-items/ri_rec/complete",
        headers,
        payload: { isCorrect: false, timeZone: "UTC" },
      });
      expect(complete.statusCode).toBe(200);
      expect(complete.json().nextReview.dueAt).toBe("2026-08-16T10:00:00.000Z");
    } finally {
      vi.useRealTimers();
    }
  });

  it("完成复习保存时区快照并支持跨时区更新", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, {
      id: "ki_tz",
      concept: "时区快照",
      correctCount: 1,
      correctStreak: 1,
    });
    await learning.createReviewItem(tenant, {
      id: "ri_tz",
      knowledgeId: "ki_tz",
      dueAt: "2020-01-01T00:00:00.000Z",
      intervalDays: 1,
      schedulerVersion: 1,
      timezoneSnapshot: "Asia/Shanghai",
    });

    const complete = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_tz/complete",
      headers,
      payload: { isCorrect: true, timeZone: "America/New_York" },
    });
    expect(complete.statusCode).toBe(200);
    expect(complete.json().nextReview.timezoneSnapshot).toBe("America/New_York");
    expect(complete.json().nextReview.schedulerVersion).toBe(2);

    const retry = await app.inject({
      method: "POST",
      url: "/v1/review-items/ri_tz/complete",
      headers,
      payload: { isCorrect: true, timeZone: "Asia/Shanghai" },
    });
    expect(retry.statusCode).toBe(409);
    const sameInput = await app.inject({ method: "POST", url: "/v1/review-items/ri_tz/complete", headers,
      payload: { isCorrect: true, timeZone: "America/New_York" } });
    expect(sameInput.statusCode).toBe(200);
    expect(sameInput.json().nextReview.timezoneSnapshot).toBe("America/New_York");
  });

  it("午夜跳过一小时的复习日从第一个有效瞬间开始", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-06T15:00:00Z"));
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    for (const [id, dueAt] of [
      ["before", "2026-09-06T03:59:59.999Z"],
      ["start", "2026-09-06T04:00:00.000Z"],
    ] as const) {
      await learning.createKnowledgeItem(tenant, { id, concept: id });
      await learning.createReviewItem(tenant, { id: "ri_" + id, knowledgeId: id, dueAt });
    }
    const response = await app.inject({
      method: "GET", url: "/v1/review-items/summary?timeZone=America%2FSantiago", headers,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ dueCount: 2, overdueCount: 1, dueTodayCount: 1 });
  });

  it("汇总接口按时区区分今日到期与逾期", async () => {
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_sum1", concept: "逾期知识点" });
    await learning.createKnowledgeItem(tenant, { id: "ki_sum2", concept: "今日知识点" });
    await learning.createReviewItem(tenant, {
      id: "ri_sum_overdue",
      knowledgeId: "ki_sum1",
      dueAt: "2020-01-01T00:00:00.000Z",
    });
    await learning.createReviewItem(tenant, {
      id: "ri_sum_today",
      knowledgeId: "ki_sum2",
      dueAt: new Date().toISOString(),
    });

    const summary = await app.inject({
      method: "GET",
      url: `/v1/review-items/summary?timeZone=${encodeURIComponent("Asia/Shanghai")}`,
      headers,
    });
    expect(summary.statusCode).toBe(200);
    const body = summary.json();
    expect(body.dueCount).toBe(2);
    expect(body.overdueCount).toBe(1);
    expect(body.dueTodayCount).toBe(1);
    expect(body.timeZone).toBe("Asia/Shanghai");
  });

  it("反馈：提交 + 列表", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/v1/feedback",
      headers,
      payload: { subjectType: "message", subjectId: "m_1", type: "inaccurate" },
    });
    expect(create.statusCode).toBe(201);

    const list = await app.inject({ method: "GET", url: "/v1/feedback", headers });
    expect(list.json().items).toHaveLength(1);
  });

  it("同意授权：授予 → 查询 → 撤销 → 不再 active", async () => {
    const grant = await app.inject({
      method: "POST",
      url: "/v1/consent",
      headers,
      payload: { purpose: "diary", scope: "auto_generate", policyVersion: "v1" },
    });
    expect(grant.statusCode).toBe(201);
    const grantId = grant.json().id as string;

    const active = await app.inject({
      method: "GET",
      url: "/v1/consent?purpose=diary&scope=auto_generate",
      headers,
    });
    expect(active.json().active).toBe(true);

    const revoke = await app.inject({
      method: "POST",
      url: `/v1/consent/${grantId}/revoke`,
      headers,
    });
    expect(revoke.statusCode).toBe(200);
    expect(revoke.json().revokedAt).toBeTruthy();

    const inactive = await app.inject({
      method: "GET",
      url: "/v1/consent?purpose=diary&scope=auto_generate",
      headers,
    });
    expect(inactive.json().active).toBe(false);
  });

  it("埋点：提交事件并持久化", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/analytics/events",
      headers,
      payload: { eventName: "app_opened", analyticsSubjectId: "pseudo_1" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().eventName).toBe("app_opened");
  });

  it("消息身份：POST /v1/messages 写入 message 表", async () => {
    const session = await app.inject({
      method: "POST",
      url: "/v1/sessions/ses_msg/turns",
      headers,
      payload: turnPayload,
    });
    expect(session.statusCode).toBe(201);

    const msg = await app.inject({
      method: "POST",
      url: "/v1/messages",
      headers,
      payload: { sessionId: "ses_msg", role: "user", label: "首问" },
    });
    expect(msg.statusCode).toBe(201);
    expect(msg.json().role).toBe("user");
  });

  it("附件：创建元数据 + 查询", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/v1/attachments",
      headers,
      payload: { objectKey: "obj/it1", mediaType: "image/png", size: 2048, purpose: "question" },
    });
    expect(create.statusCode).toBe(201);
    const id = create.json().id as string;

    const get = await app.inject({ method: "GET", url: `/v1/attachments/${id}`, headers });
    expect(get.statusCode).toBe(200);
    expect(get.json().objectKey).toBe("obj/it1");
  });

  it("会话/Turn 回归：同一 Idempotency-Key 幂等返回同一 Turn", async () => {
    const withIdem = { ...headers, "idempotency-key": "idem_it_1" };
    const first = await app.inject({
      method: "POST",
      url: "/v1/sessions/ses_turn/turns",
      headers: withIdem,
      payload: turnPayload,
    });
    expect(first.statusCode).toBe(201);
    const firstTurnId = first.json().turnId as string;

    const second = await app.inject({
      method: "POST",
      url: "/v1/sessions/ses_turn/turns",
      headers: withIdem,
      payload: turnPayload,
    });
    expect(second.statusCode).toBe(200);
    expect(second.json().turnId).toBe(firstTurnId);
  });

  it("通知列表：经仓储创建后经 API 可见", async () => {
    // 通过仓储直插一条通知，验证 GET /v1/notifications 可见
    const { SqlitePlatformRepository } = await import("@aervox/repositories");
    const platform = new SqlitePlatformRepository(db);
    await platform.createNotification(
      { workspaceId: "ws_it", subjectUserId: "usr_it" },
      { id: "ntf_1", type: "review", scheduledAt: "2026-01-01T00:00:00.000Z", channel: "in_app" },
    );

    const list = await app.inject({ method: "GET", url: "/v1/notifications", headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().items).toHaveLength(1);
  });

  it("P1 记忆投影节点：创建 + 列表 + 本地上下文共享", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/v1/memory/nodes",
      headers,
      payload: { label: "自然科学", nodeType: "topic" },
    });
    expect(create.statusCode).toBe(201);
    expect(create.json().nodeType).toBe("topic");

    const list = await app.inject({ method: "GET", url: "/v1/memory/nodes", headers });
    expect(list.json().items).toHaveLength(1);

    const other = await app.inject({
      method: "GET",
      url: "/v1/memory/nodes",
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(other.json().items).toHaveLength(1);
  });

  it("P1 知识关系：创建 + 按知识点查询 + 本地上下文共享", async () => {
    // 通过仓储创建知识点，再经 API 建关系
    const { SqliteLearningRepository } = await import("@aervox/repositories");
    const learning = new SqliteLearningRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    await learning.createKnowledgeItem(tenant, { id: "ki_a", concept: "导数" });
    await learning.createKnowledgeItem(tenant, { id: "ki_b", concept: "极限" });

    const create = await app.inject({
      method: "POST",
      url: "/v1/knowledge-relations",
      headers,
      payload: { fromKnowledgeId: "ki_a", toKnowledgeId: "ki_b", relationType: "prerequisite" },
    });
    expect(create.statusCode).toBe(201);

    const list = await app.inject({
      method: "GET",
      url: "/v1/knowledge-relations?knowledgeId=ki_a",
      headers,
    });
    expect(list.json().items).toHaveLength(1);
    expect(list.json().items[0].relationType).toBe("prerequisite");

    const other = await app.inject({
      method: "GET",
      url: "/v1/knowledge-relations?knowledgeId=ki_a",
      headers: { "x-workspace-id": "ws_other", "x-user-id": "usr_other" },
    });
    expect(other.json().items).toHaveLength(1);
  });

  it("P1 会话地图分支：创建 + 按父会话列出", async () => {
    const { SqliteConversationRepository } = await import("@aervox/repositories");
    const conv = new SqliteConversationRepository(db);
    const tenant = { workspaceId: "ws_it", subjectUserId: "usr_it" };
    const parent = await conv.createSession(tenant, "Parent");
    const child = await conv.createSession(tenant, "Child");

    const create = await app.inject({
      method: "POST",
      url: `/v1/sessions/${parent.id}/branches`,
      headers,
      payload: { childSessionId: child.id },
    });
    expect(create.statusCode).toBe(201);

    const list = await app.inject({
      method: "GET",
      url: `/v1/sessions/${parent.id}/branches`,
      headers,
    });
    expect(list.json().items).toHaveLength(1);
  });
});
