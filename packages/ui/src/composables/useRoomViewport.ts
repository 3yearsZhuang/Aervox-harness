import { onMounted, onUnmounted, type Ref } from 'vue';

// Mobile keyboards can shrink only the visual viewport. Leave pinch zoom alone.
export function useRoomViewport(element: Ref<HTMLElement | null | undefined>, enabled: boolean) {
  if (!enabled) return;
  let host: HTMLElement | null;
  function sync() {
    const viewport = window.visualViewport;
    if (!host || !viewport || viewport.scale !== 1) return;
    host.style.setProperty('--win-visible-height', viewport.height + 'px');
    host.style.setProperty('--win-visible-top', viewport.offsetTop + 'px');
  }
  onMounted(() => {
    host = element.value?.closest<HTMLElement>('.aervox-workbench') ?? null;
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
  });
  onUnmounted(() => {
    window.visualViewport?.removeEventListener('resize', sync);
    window.visualViewport?.removeEventListener('scroll', sync);
    host?.style.removeProperty('--win-visible-height');
    host?.style.removeProperty('--win-visible-top');
  });
}
