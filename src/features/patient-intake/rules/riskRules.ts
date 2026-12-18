import type { ChronicSubgroup, PatientIntakeDraft } from '../types';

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

/**
 * Rule engine minh bạch cho Bước 3.3 — luôn trả rõ từng căn cứ cảnh báo để bác sĩ & bệnh nhân đối chiếu.
 */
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

  if (risk.allergen.previousSimilarReaction === 'yes') {
    const suspect =
      risk.allergen.medication.trim() ||
      risk.allergen.food.trim() ||
      risk.allergen.insect.trim() ||
      risk.allergen.other.trim();
    reasons.push(
      suspect
        ? `Đã từng phản ứng tương tự với dị nguyên nghi ngờ (${suspect})`
        : 'Đã từng phản ứng tương tự với dị nguyên nghi ngờ lần này',
    );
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
