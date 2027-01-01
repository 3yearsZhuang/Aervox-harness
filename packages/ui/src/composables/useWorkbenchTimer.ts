import { computed, onMounted, onUnmounted, readonly, ref } from 'vue';

export const DIAL_RADIUS = 80;
export const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
export const FOCUS_PRESETS = [15, 25, 45, 60] as const;

const states = {
  idle: { label: '专注时长', action: '开始专注' },
  running: { label: '专注中', action: '暂停专注' },
  paused: { label: '已暂停', action: '继续专注' },
  complete: { label: '专注完成', action: '再来一轮' },
} as const;
export type WorkbenchTimerStatus = keyof typeof states;

export function useWorkbenchTimer(options?: {
  onSaveSettings?: () => void;
  onPetReact?: (kind: 'nod' | 'tilthead') => void;
  onPetSignal?: (kind: 'started' | 'paused' | 'completed') => void;
}) {
  const timerMinutes = ref(25);
  const timerSeconds = ref(timerMinutes.value * 60);
  const timerStatus = ref<WorkbenchTimerStatus>('idle');
  const timerRunning = computed(() => timerStatus.value === 'running');
  const timerLabel = computed(() => states[timerStatus.value].label);
  const timerAction = computed(() => states[timerStatus.value].action);
  const focusSessionAction = computed(() => timerRunning.value ? '查看计时' : timerAction.value);
  const timerDialRef = ref<SVGSVGElement | null>(null);
  const isDraggingDial = ref(false);

  const formattedTime = computed(() => {
    const minutes = String(Math.floor(timerSeconds.value / 60)).padStart(2, '0');
    const seconds = String(timerSeconds.value % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  });
  const timerSummary = computed(() => {
    if (timerStatus.value === 'idle') return `${timerMinutes.value} 分钟`;
    if (timerStatus.value === 'complete') return `已完成 ${timerMinutes.value} 分钟`;
    return `${timerLabel.value} · ${formattedTime.value}`;
  });

  // The idle dial selects minutes on a 60-minute scale. An active round
  // keeps its own scale through pause, resume and completion.
  const timerRatio = computed(() => timerStatus.value === 'idle'
    ? timerMinutes.value / 60
    : timerSeconds.value / (timerMinutes.value * 60));
  const timerArcDashoffset = computed(() => DIAL_CIRCUMFERENCE * (1 - timerRatio.value));
  const thumbAngle = computed(() => timerRatio.value * 360);

  let deadline = 0;
  let remainingMs = timerSeconds.value * 1000;
  let tick: number | undefined;
  function stopTick() {
    window.clearTimeout(tick);
    tick = undefined;
  }

  function updateRemaining() {
    if (!timerRunning.value) return;
    stopTick();
    remainingMs = Math.max(0, Math.min(remainingMs, deadline - Date.now()));
    timerSeconds.value = Math.ceil(remainingMs / 1000);
    if (!remainingMs) {
      timerStatus.value = 'complete';
      options?.onPetReact?.('nod');
      options?.onPetSignal?.('completed');
      return;
    }
    // Align the next displayed second even after a fractional pause or a hidden tab.
    tick = window.setTimeout(updateRemaining, remainingMs % 1000 || 1000);
  }

  function startTimer() {
    if (timerRunning.value) return;
    if (timerStatus.value !== 'paused') remainingMs = timerMinutes.value * 60_000;
    deadline = Date.now() + remainingMs;
    timerStatus.value = 'running';
    updateRemaining();
    options?.onPetReact?.('nod');
    options?.onPetSignal?.('started');
  }

  function pauseTimer() {
    if (!timerRunning.value) return;
    updateRemaining();
    if (!timerRunning.value) return;
    stopTick();
    timerStatus.value = 'paused';
    options?.onPetReact?.('tilthead');
    options?.onPetSignal?.('paused');
  }

  function toggleTimer() {
    if (timerRunning.value) pauseTimer();
    else startTimer();
  }

  function resetTimer() {
    stopTick();
    timerStatus.value = 'idle';
    timerSeconds.value = timerMinutes.value * 60;
  }

  function setDuration(minutes: number) {
    if (timerRunning.value || !Number.isInteger(minutes) || minutes < 1 || minutes > 60) return false;
    timerMinutes.value = minutes;
    resetTimer();
    return true;
  }

  function selectPresetMinutes(minutes: number) {
    if (minutes === timerMinutes.value && timerStatus.value !== 'complete') return;
    if (setDuration(minutes)) options?.onSaveSettings?.();
  }

  function handleDialPointerMove(event: PointerEvent) {
    const svg = timerDialRef.value;
    if (!isDraggingDial.value || !svg || timerStatus.value !== 'idle') return;
    const rect = svg.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    if (Math.hypot(dx, dy) < rect.width * .28) return;
    const degrees = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
    const minutes = Math.round(degrees / 6);
    setDuration(minutes || 60);
  }

  function handleDialPointerDown(event: PointerEvent) {
    if (timerStatus.value !== 'idle' || !event.isPrimary || event.button !== 0) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    isDraggingDial.value = true;
    handleDialPointerMove(event);
  }

  function handleDialPointerUp() {
    if (!isDraggingDial.value) return;
    isDraggingDial.value = false;
    options?.onSaveSettings?.();
  }

  function handleDialKey(event: KeyboardEvent) {
    if (timerStatus.value !== 'idle') return;
    const current = timerMinutes.value;
    const minutes: Record<string, number> = {
      ArrowUp: current + 1, ArrowRight: current + 1, ArrowDown: current - 1, ArrowLeft: current - 1,
      Home: 1, End: 60,
    };
    if (!(event.key in minutes)) return;
    event.preventDefault();
    selectPresetMinutes(minutes[event.key]);
  }

  onMounted(() => document.addEventListener('visibilitychange', updateRemaining));
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', updateRemaining);
    stopTick();
  });

  return {
    timerMinutes,
    // Kept writable for the legacy workbench host. New callers use resetTimer
    // and setDuration so the state machine remains the source of truth.
    timerSeconds,
    timerRunning,
    timerStatus: readonly(timerStatus),
    timerAction,
    focusSessionAction,
    timerLabel,
    timerSummary,
    timerDialRef,
    isDraggingDial,
    formattedTime,
    timerRatio,
    timerArcDashoffset,
    thumbAngle,
    toggleTimer,
    startTimer,
    pauseTimer,
    resetTimer,
    setDuration,
    selectPresetMinutes,
    handleDialPointerDown,
    handleDialPointerMove,
    handleDialPointerUp,
    handleDialKey,
  };
}

export type WorkbenchTimerComposable = ReturnType<typeof useWorkbenchTimer>;
