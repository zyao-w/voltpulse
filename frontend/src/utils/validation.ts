import type {
  ChargingRecordDraft,
  ChargingRecordInput,
  RecordFormErrors,
  ValidationContext,
} from '@/types'

const isPercent = (v: number) => Number.isFinite(v) && v >= 0 && v <= 100

export function validateDraft(
  draft: ChargingRecordDraft,
  ctx: ValidationContext,
): RecordFormErrors {
  const e: RecordFormErrors = {}

  if (!draft.chargedAt) e.chargedAt = '請選擇充電日期時間'

  if (draft.odometerKm == null) e.odometerKm = '請輸入目前總里程'
  else if (draft.odometerKm < 0) e.odometerKm = '里程不可為負數'
  else if (draft.odometerKm < ctx.previousOdometerKm)
    e.odometerKm = `不可小於上一筆里程 ${ctx.previousOdometerKm.toLocaleString('en-US')} km`
  else if (ctx.nextOdometerKm != null && draft.odometerKm > ctx.nextOdometerKm)
    e.odometerKm = `不可大於下一筆里程 ${ctx.nextOdometerKm.toLocaleString('en-US')} km`

  if (!isPercent(draft.socBefore)) e.socBefore = 'SOC 需介於 0–100%'
  if (!isPercent(draft.socAfter)) e.socAfter = 'SOC 需介於 0–100%'
  else if (!e.socBefore && draft.socAfter <= draft.socBefore)
    e.socAfter = '充電後 SOC 必須高於充電前 SOC'

  if (draft.energyKwh == null) e.energyKwh = '請輸入充電電量'
  else if (draft.energyKwh <= 0) e.energyKwh = '電量必須大於 0'

  if (draft.costNtd != null && draft.costNtd < 0) e.costNtd = '費用不可為負數'

  if (!draft.chargeType) e.chargeType = '請選擇充電類型'

  return e
}

/** 將已通過驗證的草稿轉成可儲存的輸入。驗證未通過時回傳 null。 */
export function draftToInput(draft: ChargingRecordDraft): ChargingRecordInput | null {
  if (draft.odometerKm == null || draft.energyKwh == null || !draft.chargeType) return null
  return {
    chargedAt: draft.chargedAt,
    odometerKm: draft.odometerKm,
    socBefore: draft.socBefore,
    socAfter: draft.socAfter,
    energyKwh: draft.energyKwh,
    costNtd: draft.costNtd,
    chargeType: draft.chargeType,
    location: draft.location.trim(),
    note: draft.note.trim(),
  }
}
