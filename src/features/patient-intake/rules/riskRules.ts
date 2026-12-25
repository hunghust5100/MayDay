import type { AllergenSuspect, ChronicSubgroup, IntakeRiskScreenData, PatientIntakeDraft, SuspectKey, YesNoUnknown } from '../types';

export type RiskEvaluation = {
  isHighRisk: boolean;
  reasons: string[];
};

const HIGH_RISK_COMORBIDITIES = new Set([
  'asthma',
  'copd',
  'cardiovascular',
  'recurrent_syncope',
  'mastocytosis',
]);

const COMORBIDITY_LABELS: Record<string, string> = {
  asthma: 'Bệnh nền hen phế quản',
  copd: 'Bệnh nền phổi tắc nghẽn mạn tính (COPD)',
  allergic_rhinitis: 'Viêm mũi dị ứng',
  cardiovascular: 'Bệnh lý tim mạch',
  recurrent_syncope: 'Tiền sử ngất tái diễn',
  mastocytosis: 'Rối loạn tế bào mast',
  atopic_dermatitis: 'Viêm da cơ địa',
};

export const suspects = [
  { key: 'food', label: 'Thức ăn' },
  { key: 'medication', label: 'Thuốc' },
  { key: 'insect', label: 'Côn trùng đốt / chích' },
  { key: 'other', label: 'Yếu tố khác' },
] as const;

export function reactionFor(allergen: AllergenSuspect, key: SuspectKey) {
  if (!allergen[key].trim()) return undefined;
  const legacy = suspects.filter((item) => allergen[item.key].trim()).length === 1
    ? allergen.previousSimilarReaction : undefined;
  return allergen.reactions?.[key] ?? legacy ?? undefined;
}

export function changeSuspect(allergen: AllergenSuspect, key: SuspectKey, value: string): AllergenSuspect {
  const reactions = { ...allergen.reactions };
  delete reactions[key];
  return { ...allergen, [key]: value, reactions, previousSimilarReaction: null };
}

export function asOptionalBoolean(answer?: YesNoUnknown | null) {
  return answer === 'yes' ? true : answer === 'no' ? false : undefined;
}

export function allergyContext(allergen: AllergenSuspect) {
  return {
    suspected_food: allergen.food.trim() || undefined,
    suspected_medication: allergen.medication.trim() || undefined,
    suspected_insect: allergen.insect.trim() || undefined,
    other_suspected_trigger: allergen.other.trim() || undefined,
    previous_food_reaction: asOptionalBoolean(reactionFor(allergen, 'food')),
    previous_medication_reaction: asOptionalBoolean(reactionFor(allergen, 'medication')),
    previous_insect_reaction: asOptionalBoolean(reactionFor(allergen, 'insect')),
    previous_other_trigger_reaction: asOptionalBoolean(reactionFor(allergen, 'other')),
  };
}

export function historyIssue(risk: IntakeRiskScreenData) {
  const missing = suspects.find(({ key }) => risk.allergen[key].trim() && !reactionFor(risk.allergen, key));
  if (missing) return `Vui lòng chọn tiền sử phản ứng với nhóm “${missing.label}”.`;
  if (!risk.hasAllergyHistory) return 'Vui lòng chọn tiền sử dị ứng hoặc “Không rõ”.';
  if (!risk.hasAnaphylaxisHistory) return 'Vui lòng chọn tiền sử phản vệ hoặc “Không rõ”.';
  if (risk.hasAllergyHistory === 'yes' && !risk.foodAllergyDetail?.trim() &&
    !risk.medicationAllergyDetail?.trim() && !risk.allergyHistoryDetail.trim()) {
    return 'Hãy ghi tác nhân gây dị ứng hoặc nhập “Không rõ” nếu chưa biết.';
  }
  if (risk.hasAnaphylaxisHistory === 'yes' && !risk.anaphylaxisHistoryDetail.trim()) {
    return 'Hãy ghi tác nhân gây phản vệ hoặc nhập “Không rõ” nếu chưa biết.';
  }
  return null;
}

export function chronicHistory(risk: IntakeRiskScreenData) {
  return {
    b7Allergy: risk.hasAllergyHistory,
    b7AllergyDetail: risk.hasAllergyHistory === 'yes' ? risk.allergyHistoryDetail.trim() : '',
    b7FoodAllergyDetail: risk.hasAllergyHistory === 'yes' ? risk.foodAllergyDetail?.trim() : '',
    b7MedicationAllergyDetail: risk.hasAllergyHistory === 'yes' ? risk.medicationAllergyDetail?.trim() : '',
    b7Anaphylaxis: risk.hasAnaphylaxisHistory,
    b7AnaphylaxisDetail: risk.hasAnaphylaxisHistory === 'yes' ? risk.anaphylaxisHistoryDetail.trim() : '',
  };
}

export function triState(value: YesNoUnknown | null) {
  return value === 'yes' ? 'CO' : value === 'no' ? 'KHONG' : value === 'unknown' ? 'KHONG_RO' : undefined;
}

export function familyHistory(value: YesNoUnknown | null, detail: string) {
  return {
    family_history: value === 'yes' ? 'Co' : value === 'no' ? 'Khong' : 'Khong ro',
    family_history_details: value === 'yes' ? detail.trim() || 'Chưa ghi rõ' : undefined,
  };
}

export function positiveDetail(answer: YesNoUnknown | null, detail?: string) {
  return answer === 'yes' ? detail?.trim() || 'Chưa ghi rõ' : undefined;
}

export function allergyHistory(data: Pick<PatientIntakeDraft['chronic'], keyof ReturnType<typeof chronicHistory>>) {
  const yes = data.b7Allergy === 'yes';
  const food = yes ? data.b7FoodAllergyDetail?.trim() : '';
  const medication = yes ? data.b7MedicationAllergyDetail?.trim() : '';
  const other = yes ? data.b7AllergyDetail.trim() : '';
  return {
    tien_su_di_ung: triState(data.b7Allergy),
    di_ung_thuc_an: food ? true : undefined,
    di_ung_thuc_an_ghi_ro: food || undefined,
    di_ung_thuoc: medication ? true : undefined,
    di_ung_thuoc_ghi_ro: medication || undefined,
    di_ung_di_nguyen_khac: other && other.toLowerCase() !== 'không rõ' ? true : undefined,
    di_ung_di_nguyen_khac_ghi_ro: other && other.toLowerCase() !== 'không rõ' ? other : undefined,
    tien_su_phan_ve: asOptionalBoolean(data.b7Anaphylaxis),
    tien_su_phan_ve_ghi_ro: positiveDetail(data.b7Anaphylaxis, data.b7AnaphylaxisDetail),
  };
}

// Ngưỡng ở slide 6 và 17 chưa chốt. Giữ các cờ hiện có cho UI, không suy ra chẩn đoán.
export function evaluateRiskScreen(draft: PatientIntakeDraft): RiskEvaluation {
  const reasons: string[] = [];
  const { risk } = draft;

  if (risk.hasAnaphylaxisHistory === 'yes') {
    reasons.push(
      risk.anaphylaxisHistoryDetail.trim()
        ? `Tiền sử phản vệ: ${risk.anaphylaxisHistoryDetail.trim()}`
        : 'Có tiền sử phản vệ trước đây',
    );
  }

  if (risk.photoTrend === 'worse') {
    reasons.push('Tổn thương lan rộng hoặc nặng lên nhanh so với trước');
  }

  for (const { key, label } of suspects) {
    if (reactionFor(risk.allergen, key) === 'yes') {
      reasons.push(`Từng phản ứng tương tự — ${label}: ${risk.allergen[key].trim()}`);
    }
  }

  for (const code of risk.comorbidities) {
    if (HIGH_RISK_COMORBIDITIES.has(code)) {
      reasons.push(COMORBIDITY_LABELS[code] ?? `Bệnh nền nguy cơ cao (${code})`);
    }
  }

  return {
    isHighRisk: reasons.length > 0,
    reasons,
  };
}

/**
 * Xác định phân nhóm dự kiến cho Nhánh B (B.0 — Slide 9).
 */
export function inferChronicSubgroup(draft: PatientIntakeDraft): ChronicSubgroup {
  const lesion = draft.chronic.b2Manifestation ?? draft.classify.lesionKind;
  if (lesion === 'angioedema') return 'angioedema_only';

  const triggers = draft.chronic.b3Triggers;
  const hasSpontaneous = triggers.includes('spontaneous') || triggers.length === 0;
  const hasInducible = triggers.some((t) => t !== 'spontaneous');

  if (hasInducible && hasSpontaneous && triggers.length > 1) return 'csu_cindu';
  if (hasInducible && !hasSpontaneous) return 'cindu';
  return 'csu';
}
