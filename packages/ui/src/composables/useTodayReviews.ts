import { computed, ref, shallowRef, watch } from 'vue';
import type { KnowledgeItemDto, LearningStorePort, ReviewCompletionDto, ReviewItemDto, ReviewStorePort } from '@aervox/api-client';

type Reviews = Pick<ReviewStorePort, 'dueReviews' | 'completedReviews' | 'loadReviews' | 'getKnowledgeItem' | 'completeReview'>;
type Rating = { id: string; isCorrect: boolean };

export function useTodayReviews(api: Reviews, resource: LearningStorePort['resources']['reviews']) {
  const hidden = ref(new Set<string>());
  const selected = shallowRef<ReviewItemDto>();
  const knowledge = shallowRef<KnowledgeItemDto>();
  const receipt = shallowRef<ReviewCompletionDto>();
  const reading = ref(false);
  const readError = ref('');
  const reviewBusyId = ref<string | null>(null);
  const reviewError = ref<string | null>(null);
  const pending = shallowRef<Rating>();
  let generation = 0;

  const due = computed(() => resource.loaded.value && !resource.error.value
    ? api.dueReviews.value.filter(item => item.status === 'active') : []);
  const visible = computed(() => due.value.filter(item => !hidden.value.has(item.id)));
  const history = computed(() => resource.loaded.value && !resource.error.value ? api.completedReviews.value : []);
  const busy = computed(() => reading.value || !!reviewBusyId.value || resource.loading.value);

  function closeDetail() {
    generation++;
    reading.value = false;
    readError.value = '';
    selected.value = undefined;
    knowledge.value = undefined;
  }
  // Do not display a late knowledge response after selection, revocation or refresh.
  watch(due, items => {
    if (selected.value && !items.some(item => item.id === selected.value?.id
      && item.knowledgeId === selected.value.knowledgeId)) closeDetail();
  }, { flush: 'sync' });

  watch(history, rows => {
    if (receipt.value && !rows.some(row => row.id === receipt.value?.completed.id
      && row.knowledgeId === receipt.value.completed.knowledgeId)) receipt.value = undefined;
  }, { flush: 'sync' });

  async function read(item: ReviewItemDto) {
    if (pending.value || reviewBusyId.value || !visible.value.some(row => row.id === item.id && row.knowledgeId === item.knowledgeId)) return;
    closeDetail();
    const stamp = generation;
    selected.value = item;
    reading.value = true;
    try {
      const result = await api.getKnowledgeItem(item.knowledgeId);
      if (result.id !== item.knowledgeId || !result.concept.trim()) throw new Error('Missing knowledge');
      if (stamp === generation) knowledge.value = result;
    } catch {
      if (stamp === generation) readError.value = '暂时无法读取知识内容。';
    } finally {
      if (stamp === generation) reading.value = false;
    }
  }

  async function refresh() {
    if (reviewBusyId.value || resource.loading.value) return;
    closeDetail();
    receipt.value = undefined;
    try {
      await api.loadReviews();
    } catch {
      // Resource state is the single source of loading errors.
    }
  }

  // The workbench owns the in-flight rating even if the sheet closes. Only an
  // acknowledged receipt can release it. A retry keeps the original answer.
  async function completeReview(id: string, isCorrect: boolean) {
    if (reviewBusyId.value || (pending.value && pending.value.id !== id)) return;
    const rating = pending.value ?? { id, isCorrect };
    pending.value = rating;
    reviewBusyId.value = id;
    reviewError.value = null;
    receipt.value = undefined;
    try {
      const result = await api.completeReview(rating.id, rating.isCorrect);
      if (result.completed.id !== rating.id || result.completed.completionIsCorrect !== rating.isCorrect) {
        throw new Error('Mismatched review receipt');
      }
      if (!resource.error.value) receipt.value = result;
      pending.value = undefined;
      closeDetail();
    } catch {
      console.warn('[useTodayReviews] 未收到有效的复习回执，等待重试。');
      reviewError.value = '复习结果尚未确认。';
    } finally {
      reviewBusyId.value = null;
    }
  }

  function grade(isCorrect: boolean) {
    const item = selected.value;
    if (!item || busy.value || pending.value || knowledge.value?.id !== item.knowledgeId) return;
    return completeReview(item.id, isCorrect);
  }

  return {
    visible, history, busy, selected, knowledge, reading, readError, receipt,
    loading: resource.loading, loaded: resource.loaded, error: resource.error,
    reviewBusyId, reviewError, pending, refresh, read, closeDetail, grade, completeReview,
    retry() {
      if (pending.value) return completeReview(pending.value.id, pending.value.isCorrect);
    },
    hide(id: string) {
      if (busy.value || pending.value) return;
      hidden.value.add(id);
      if (selected.value?.id === id) closeDetail();
    },
    hasHidden: computed(() => due.value.length > visible.value.length),
    showAll() { hidden.value.clear(); },
  };
}
