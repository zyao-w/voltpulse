import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** 數字跳動動畫：掛載時從 0 數到目標值，之後來源值改變時從目前顯示值過渡 */
export function useCountUp(source: () => number | null, duration = 900): Ref<number> {
  const display = ref(0)
  let frame = 0

  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function animateTo(target: number | null) {
    cancelAnimationFrame(frame)
    const to = target ?? 0
    if (reduced) {
      display.value = to
      return
    }
    const from = display.value
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      display.value = from + (to - from) * (1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  onMounted(() => animateTo(source()))
  watch(source, animateTo)
  onBeforeUnmount(() => cancelAnimationFrame(frame))
  return display
}
