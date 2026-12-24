import { t } from '@/i18n'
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

  if (!draft.chargedAt) e.chargedAt = t('validation.chargedAt')

  if (draft.odometerKm == null) e.odometerKm = t('validation.odometerRequired')
  else if (draft.odometerKm < 0) e.odometerKm = t('validation.odometerNegative')
  else if (draft.odometerKm < ctx.previousOdometerKm)
    e.odometerKm = t('validation.odometerBelowPrevious', { value: ctx.previousOdometerKm.toLocaleString('en-US') })
  else if (ctx.nextOdometerKm != null && draft.odometerKm > ctx.nextOdometerKm)
    e.odometerKm = t('validation.odometerAboveNext', { value: ctx.nextOdometerKm.toLocaleString('en-US') })

  if (!isPercent(draft.socBefore)) e.socBefore = t('validation.socRange')
  if (!isPercent(draft.socAfter)) e.socAfter = t('validation.socRange')
  else if (!e.socBefore && draft.socAfter <= draft.socBefore)
    e.socAfter = t('validation.socAfterHigher')

  if (draft.energyKwh == null) e.energyKwh = t('validation.energyRequired')
  else if (draft.energyKwh <= 0) e.energyKwh = t('validation.energyPositive')

  if (draft.costNtd != null && draft.costNtd < 0) e.costNtd = t('validation.costNegative')

  if (!draft.chargeType) e.chargeType = t('validation.chargeType')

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
