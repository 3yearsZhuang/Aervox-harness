import { computed, markRaw, onMounted, ref, watch, type Component, type Ref } from 'vue';
import {
  Clock3,
  History,
  ListTodo,
  NotebookPen,
} from 'lucide-vue-next';
import {
  AervoxHttpError,
  type LearningStorePort,
  useAervoxDiary,
  type DiaryDto,
  type GenerateTodayResultDto,
} from '@aervox/api-client';
import { detectDiaryGeneratedBy } from '@aervox/contracts';
import { MizukiExpression } from '../live2d/model';
import { petReactKind } from '../live2d/petReactions';
import type { UIRegistry } from '../registry/ui-registry';
import type { WorkbenchCardContribution } from '../registry/types';
import { useTodayReviews } from './useTodayReviews';
import type { ToolId } from './useWorkbenchLayout';

export type CardId = string;

export interface CardDefinition extends WorkbenchCardContribution {}


export interface DiaryView {
  localDate: string;
  title: string;
  content: string;
  generatedBy: 'llm' | 'template';
  materialCount: number;
  mode: 'created' | 'rewritten' | 'existing';
}


const toDiaryView = (result: GenerateTodayResultDto): DiaryView => ({
  localDate: result.localDate,
  title: result.title,
  content: result.content,
  generatedBy: result.generatedBy,
  materialCount: result.materialCount,
  mode: result.mode,
});
const toDiaryViewFromRow = (row: DiaryDto): DiaryView => ({
  localDate: row.localDate,
  title: row.title,
  content: row.content,
  generatedBy: detectDiaryGeneratedBy(row.content),
  materialCount: 0,
  mode: 'existing',
});

export const todayLocalDate = (): string =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());


type CardLearningPort = Pick<LearningStorePort, 'goals' | 'dueReviews' | 'completedReviews' | 'getKnowledgeItem' | 'loadGoals' | 'loadReviews' | 'updateGoal' | 'completeReview'> & {
  resources: Pick<LearningStorePort['resources'], 'goals' | 'reviews'>;
};

export function useWorkbenchCards(options: {
  learning: CardLearningPort;
  timerSummary?: Readonly<Ref<string>>;
  timerRunning?: Readonly<Ref<boolean>>;
  formattedTime?: Readonly<Ref<string>>;
  storyCount: Ref<number>;
  onOpenTool: (tool: ToolId) => void;
  recordActivity: (source: 'aervox.activity' | 'aervox.operation', eventType: string, payloadText?: string, metadata?: Record<string, unknown>) => void;
  registry?: UIRegistry;
}) {
  const api = options.learning;
  const diaryApi = useAervoxDiary();
  const timerSummary = options.timerSummary ?? computed(() => options.timerRunning?.value
    ? `专注中 · ${options.formattedTime?.value ?? ''}`
    : options.formattedTime?.value ?? '25 分钟');
  onMounted(() => { void Promise.allSettled([api.loadGoals(), api.loadReviews()]); });

  const {
    goals,
    dueReviews,
  } = api;

  const cardSlots = ref<Array<CardId | null>>(['todo', null]);
  let savedCardSlots: Array<CardId | null> | null = null;
  const slotPresets = new Map<symbol, {owner: string; slots: Array<CardId | null>}>();
  let diarySlotRestore: CardId | null | undefined = undefined;

  // 日记状态
  const todayDiary = ref<DiaryView | null>(null);
  const viewingDiary = ref<DiaryView | null>(null);
  const diaryHistory = ref<DiaryDto[]>([]);
  const diaryDate = ref(todayLocalDate());
  const diaryLoading = ref(false);
  const diaryWriting = ref(false);
  const diaryBusy = computed(() => diaryLoading.value || diaryWriting.value);
  const diaryError = ref<string | null>(null);
  const diaryHistoryError = ref<string | null>(null);
  const diaryDisplayContent = computed(() =>
    (viewingDiary.value?.content ?? '').replace(/^标题[：:].*\n\n?/, ''),
  );
  let readVersion = 0;
  let historyVersion = 0;

  async function loadDiaryHistory() {
    const version = ++historyVersion;
    diaryHistoryError.value = null;
    try {
      const rows = await diaryApi.listDiaries(30);
      if (version === historyVersion) diaryHistory.value = rows;
    } catch {
      if (version === historyVersion) diaryHistoryError.value = '暂时无法读取日记列表。';
    }
  }

  async function openDiary() {
    if (diaryWriting.value) return;
    await Promise.all([selectDiaryDate(todayLocalDate()), loadDiaryHistory()]);
  }

  async function selectDiaryDate(localDate: string) {
    if (diaryWriting.value) return;
    const version = ++readVersion;
    diaryDate.value = localDate;
    diaryLoading.value = true;
    diaryError.value = null;
    viewingDiary.value = null;
    try {
      const row = await diaryApi.getDiaryByDate(localDate);
      if (version !== readVersion) return;
      viewingDiary.value = toDiaryViewFromRow(row);
      if (localDate === todayLocalDate()) todayDiary.value = viewingDiary.value;
    } catch (error) {
      if (version !== readVersion) return;
      if (localDate === todayLocalDate() && error instanceof AervoxHttpError && error.status === 404) {
        todayDiary.value = null;
      } else {
        diaryError.value = '暂时无法读取这篇日记。';
      }
    } finally {
      if (version === readVersion) diaryLoading.value = false;
    }
  }

  async function generateDiaryNow() {
    if (diaryBusy.value || (diaryError.value && !viewingDiary.value)) return;
    if (diaryDate.value !== todayLocalDate()) return openDiary();
    diaryWriting.value = true;
    diaryError.value = null;
    try {
      const result = await diaryApi.generateToday({ rewrite: todayDiary.value?.localDate === diaryDate.value });
      todayDiary.value = toDiaryView(result);
      viewingDiary.value = todayDiary.value;
      diaryDate.value = result.localDate;
      await loadDiaryHistory();
    } catch {
      diaryError.value = '日记没有写完，请稍后再试。';
    } finally {
      diaryWriting.value = false;
    }
  }

  // 待办清单
  const todos = ref<Array<{ id: number; text: string; done: boolean }>>([]);
  const newTodo = ref('');
  const unfinishedTodos = computed(() => todos.value.filter((todo) => !todo.done));
  const completedTodoCount = computed(() => todos.value.length - unfinishedTodos.value.length);
  const syncGoals = computed(() => goals.value.filter((goal) => goal.status === 'active' || goal.status === 'paused'));
  const syncReviewCount = computed(() => dueReviews.value.length);
  const syncError = computed(() => [api.resources.goals.error.value, api.resources.reviews.error.value].filter(Boolean).join('；'));
  const syncedTodoCount = computed(() => syncGoals.value.length + syncReviewCount.value);
  const goalBusyId = ref<string | null>(null);

  function addTodo() {
    const text = newTodo.value.trim();
    if (!text) return;
    todos.value.unshift({ id: Date.now(), text, done: false });
    newTodo.value = '';
  }

  async function completeGoalFromTodo(goalId: string) {
    goalBusyId.value = goalId;
    try {
      await api.updateGoal(goalId, { status: 'completed' });
    } catch {
      console.error('更新学习目标失败');
    } finally {
      goalBusyId.value = null;
    }
  }

  async function toggleGoalPausedFromTodo(goalId: string, next: 'active' | 'paused') {
    goalBusyId.value = goalId;
    try {
      await api.updateGoal(goalId, { status: next });
    } catch {
      console.error('更新学习目标失败');
    } finally {
      goalBusyId.value = null;
    }
  }

  const reviews = useTodayReviews(api, api.resources.reviews);
  const { reviewBusyId, reviewError, completeReview } = reviews;

  // 核心内置卡片
  const coreCards: CardDefinition[] = [
    {
      id: 'todo',
      label: '待办清单',
      group: '安排',
      keywords: ['待办', '清单'],
      description: '勾选完成今天的待办事项',
      icon: ListTodo,
      summary: () => `待完成 ${unfinishedTodos.value.length} 件`,
      action: () => options.onOpenTool('todo'),
      priority: 70,
    },
    {
      id: 'timer',
      label: '专注',
      group: '计时',
      keywords: ['番茄钟', '倒计时', '专注计时'],
      description: '专注计时',
      icon: Clock3,
      summary: () => timerSummary.value,
      action: () => options.onOpenTool('timer'),
      priority: 60,
    },
    {
      id: 'history',
      label: '对话回看',
      group: '记录',
      keywords: ['回到这句', '历史抽屉'],
      description: '回顾与思隅的历史对话',
      icon: History,
      summary: () => `${options.storyCount.value} 条对话记录`,
      action: () => options.onOpenTool('history'),
      priority: 50,
    },
    {
      id: 'diary',
      label: '今日日记',
      group: '日记',
      keywords: ['往期日记', '日记本'],
      description: 'AI 按今天记忆写的日记',
      icon: NotebookPen,
      summary: () => todayDiary.value?.title ?? 'AI 每日日记',
      action: () => options.onOpenTool('diary'),
      priority: 40,
    },
  ];

  // 卡片目录：内置核心卡片与注册层插件卡片动态合并，按 priority 降序排序
  const cardCatalog = computed<CardDefinition[]>(() => {
    const pluginCards = options.registry?.getCards() ?? [];
    const byId = new Map([...pluginCards, ...coreCards].map(card => [card.id, card]));
    return [...byId.values()].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  });

  const QUICK_TOOLS_STORAGE_KEY = 'aervox-quick-tools';

  function loadSavedQuickToolIds(): string[] | null {
    try {
      const raw = localStorage.getItem(QUICK_TOOLS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return [...new Set(parsed.filter((item): item is string => typeof item === 'string'))];
      }
    } catch {
      // 容错处理：忽略非法的 JSON 缓存
    }
    return null;
  }

  function persistQuickToolIds(ids: string[] | null) {
    try {
      if (ids === null) {
        localStorage.removeItem(QUICK_TOOLS_STORAGE_KEY);
      } else {
        localStorage.setItem(QUICK_TOOLS_STORAGE_KEY, JSON.stringify(ids));
      }
    } catch {
      // 忽略受限环境下的写入失败
    }
  }

  const customQuickToolIds = ref<string[] | null>(loadSavedQuickToolIds());

  // Default pins are stable. An explicitly empty list stays empty across plugin changes.
  const activeQuickCards = computed<CardDefinition[]>(() => {
    if (customQuickToolIds.value === null) {
      return cardCatalog.value.filter(card => card.id === 'todo' || card.id === 'timer');
    }
    const map = new Map(cardCatalog.value.map((c) => [c.id, c]));
    const result: CardDefinition[] = [];
    for (const id of customQuickToolIds.value) {
      const card = map.get(id);
      if (card) result.push(card);
    }
    return result;
  });

  // 更多可添加的快捷卡片列表：已注册卡片中未被纳入当前快捷方式的项
  const availableQuickCards = computed<CardDefinition[]>(() => {
    const activeSet = new Set(activeQuickCards.value.map(card => card.id));
    return cardCatalog.value.filter((card) => !activeSet.has(card.id));
  });

  function addQuickTool(id: string) {
    const current = customQuickToolIds.value !== null
      ? [...customQuickToolIds.value]
      : activeQuickCards.value.map((c) => c.id);
    if (!current.includes(id)) {
      current.push(id);
    }
    customQuickToolIds.value = current;
    persistQuickToolIds(current);
  }

  function removeQuickTool(id: string) {
    const current = customQuickToolIds.value !== null
      ? [...customQuickToolIds.value]
      : activeQuickCards.value.map((c) => c.id);
    const next = current.filter((item) => item !== id);
    customQuickToolIds.value = next;
    persistQuickToolIds(next);
  }

  function moveQuickTool(id: string, direction: 'up' | 'down') {
    const current = customQuickToolIds.value !== null
      ? [...customQuickToolIds.value]
      : activeQuickCards.value.map((c) => c.id);
    const index = current.indexOf(id);
    if (index === -1) return;
    const active = activeQuickCards.value.map(card => card.id);
    const from = active.indexOf(id);
    if (from < 0) return;
    const neighbor = active[direction === 'up' ? from - 1 : from + 1];
    if (!neighbor) return;
    const targetIndex = current.indexOf(neighbor);
    current[index] = neighbor;
    current[targetIndex] = id;
    customQuickToolIds.value = current;
    persistQuickToolIds(current);
  }

  function resetQuickTools() {
    customQuickToolIds.value = null;
    persistQuickToolIds(null);
  }

  const slotCards = computed(() => cardSlots.value.map((id) => (id ? cardCatalog.value.find((card) => card.id === id) ?? null : null)));

  function isCardPicked(id: CardId) {
    return cardSlots.value.includes(id);
  }

  /** 槽位布局落盘：用户显式选择与预设恢复共用同一键与格式，避免两处写法漂移 */
  function persistCardSlots() {
    localStorage.setItem('aervox-side-cards', JSON.stringify(cardSlots.value));
  }

  function selectCard(slot: number, id: CardId | null, event?: MouseEvent) {
    if (slot === 0 && id === null && cardSlots.value[0] === 'diary' && diarySlotRestore !== undefined) {
      cardSlots.value = cardSlots.value.map((current, index) => (index === 0 ? diarySlotRestore : current)) as Array<CardId | null>;
      diarySlotRestore = undefined;
      persistCardSlots();
      const slotEl = (event?.target as HTMLElement | null)?.closest?.('.side-card-slot') ?? undefined;
      petReactKind('shake', { expression: MizukiExpression.face_trouble_01, lookAtEl: slotEl });
      return;
    }
    cardSlots.value = cardSlots.value.map((current, index) => (index === slot ? id : current));
    persistCardSlots();
    const slotEl = (event?.target as HTMLElement | null)?.closest?.('.side-card-slot') ?? undefined;
    if (id) petReactKind('glad', { expression: MizukiExpression.face_smile_03, lookAtEl: slotEl, lookDuration: 3600 });
    else petReactKind('shake', { expression: MizukiExpression.face_trouble_01, lookAtEl: slotEl });
  }

  function activateCard(card: CardDefinition, event?: MouseEvent | KeyboardEvent) {
    const cardEl = (event?.currentTarget as HTMLElement | null)?.closest?.('.side-card') ?? undefined;
    petReactKind('forward', { expression: MizukiExpression.face_notice_01, lookAtEl: cardEl });
    card.action();
  }

  /** Each acquisition owns one opaque token; releasing A cannot reset B's preset. */
  function acquireSlotPreset(owner: string, slots: Array<CardId | null>): () => void {
    if (!owner || slots.length !== cardSlots.value.length) throw new Error('invalid_card_preset');
    if (!slotPresets.size) savedCardSlots = [...cardSlots.value];
    const token = Symbol(owner);
    slotPresets.set(token, {owner, slots: [...slots]});
    cardSlots.value = [...slots];
    return () => {
      const current = [...slotPresets.keys()].at(-1);
      if (!slotPresets.delete(token) || current !== token) return;
      const next = [...slotPresets.values()].at(-1);
      if (next) cardSlots.value = [...next.slots];
      else if (savedCardSlots) {
        cardSlots.value = savedCardSlots;
        savedCardSlots = null;
        persistCardSlots();
      }
    };
  }

  function setDiarySlotRestore(val: CardId | null | undefined) {
    diarySlotRestore = val;
  }

  return {
    dueReviews,
    reviews,
    diaryApi,
    cardSlots,
    slotCards,
    cardCatalog,
    customQuickToolIds,
    activeQuickCards,
    availableQuickCards,
    addQuickTool,
    removeQuickTool,
    moveQuickTool,
    resetQuickTools,
    todayDiary,
    viewingDiary,
    diaryHistory,
    diaryDate,
    diaryLoading,
    diaryWriting,
    diaryHistoryError,
    loadDiaryHistory,
    diaryBusy,
    diaryError,
    diaryDisplayContent,
    todos,
    newTodo,
    unfinishedTodos,
    completedTodoCount,
    syncGoals,
    syncReviewCount,
    syncedTodoCount,
    syncError,
    goalBusyId,
    reviewBusyId,
    reviewError,
    openDiary,
    selectDiaryDate,
    generateDiaryNow,
    addTodo,
    completeGoalFromTodo,
    toggleGoalPausedFromTodo,
    completeReview,
    isCardPicked,
    selectCard,
    activateCard,
    acquireSlotPreset,
    setDiarySlotRestore,
  };
}

export type WorkbenchCardsComposable = ReturnType<typeof useWorkbenchCards>;
