import type { ChartScale } from '@/types'

let counter = 0
/** 產生唯一 id，供 SVG gradient / filter 使用 */
export function uid(prefix = 'c'): string {
  counter += 1
  return `${prefix}-${counter}`
}

/** 計算好看的座標軸刻度 */
export function niceScale(min: number, max: number, count = 4): ChartScale {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, step: 0.25 }
  if (max === min) {
    if (max === 0) return { min: 0, max: 1, step: 1 / count }
    min = min > 0 ? 0 : min * 2
    max = max > 0 ? max * 1.2 : 0
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const f = raw / mag
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag
  return {
    min: Math.floor(min / step) * step,
    max: Math.ceil(max / step) * step,
    step,
  }
}

export function scaleTicks(scale: ChartScale): number[] {
  const ticks: number[] = []
  const n = Math.round((scale.max - scale.min) / scale.step)
  for (let i = 0; i <= n; i++) ticks.push(scale.min + i * scale.step)
  return ticks
}

/** 估算 SVG 文字寬度（中日韓字元視為 2 倍寬） */
export function textWidth(text: string, fontSize = 12): number {
  let w = 0
  for (const ch of text) w += ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.58
  return w
}

export interface Point {
  x: number
  y: number
}

/** Catmull-Rom → cubic bezier 平滑曲線路徑 */
export function smoothPath(points: Point[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${points[0]!.x},${points[0]!.y}`
  let d = `M${points[0]!.x},${points[0]!.y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!
    const p1 = points[i]!
    const p2 = points[i + 1]!
    const p3 = points[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x},${p2.y}`
  }
  return d
}
