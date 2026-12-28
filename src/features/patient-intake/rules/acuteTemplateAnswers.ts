import type { AnswerInput } from '@/shared/types/clinical-form';

import type { ChronicSubgroup, CompareVsUsual, PatientIntakeDraft, TimingEntry, YesNoUnknown } from '../types';

export type TemplateLike = {
  sections: readonly {
    questions: readonly {
      question_id: string;
      options?: readonly { id?: string | number; option_value: string }[];
    }[];
  }[];
};

type TemplateQuestionLike = TemplateLike['sections'][number]['questions'][number];

export const ACUTE_TEMPLATE_CODE = 'CAP_TU_KHAI';

const VS_USUAL_MAP: Record<CompareVsUsual, string> = {
  new: 'moi_xuat_hien',
  worsened: 'tang_nang',
  unchanged: 'khong_thay_doi',
};

const YES_NO_MAP: Record<YesNoUnknown, string> = {
  yes: 'co',
  no: 'khong',
  unknown: 'khong_ro',
};

const TIMING_LABEL_MAP: Record<string, string> = {
  before: 'Trước khi nổi mày đay',
  concurrent: 'Đồng thời',
  after: 'Sau khi nổi mày đay',
  none: 'Không có',
};

export function chronicSubgroupToPrimaryDiagnosis(subgroup: ChronicSubgroup | null | undefined): string {
  switch (subgroup) {
    case 'cindu':
      return 'CIndU';
    case 'csu_cindu':
      return 'CSU + CIndU';
    case 'angioedema_only':
      return 'Phu mach don thuan';
    case 'csu':
    default:
      return 'CSU';
  }
}

function findQuestion(template: TemplateLike, questionId: string): TemplateQuestionLike | undefined {
  for (const section of template.sections) {
    const found = section.questions.find((q) => q.question_id === questionId);
    if (found) return found;
  }
  return undefined;
}

function optionIdFor(question: TemplateQuestionLike | undefined, optionValue: string): number | null {
  const opt = question?.options?.find((o) => o.option_value === optionValue);
  if (!opt) return null;
  const parsed = Number(opt.id);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function filterValidOptionValues(question: TemplateQuestionLike | undefined, values: string[]): string[] {
  const unique = Array.from(new Set(values.filter(Boolean)));
  if (!question?.options?.length) return unique;
  const allowed = new Set(question.options.map((o) => o.option_value));
  return unique.filter((v) => allowed.has(v));
}

function formatTiming(entry: TimingEntry | undefined): string {
  if (!entry?.relation) return '';
  const base = TIMING_LABEL_MAP[entry.relation] ?? entry.relation;
  if (entry.relation === 'none' || entry.relation === 'concurrent') return base;
  const days = entry.daysBefore?.trim();
  return days ? `${base} (${days} ngày)` : base;
}

function includesAny(items: readonly string[], needles: readonly string[]): boolean {
  const lower = items.map((s) => s.toLowerCase());
  return needles.some((n) => lower.some((item) => item.includes(n)));
}

function mapSkinSymptoms(items: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['phù mạch'])) out.push('phu_mach');
  if (includesAny(items, ['sẩn phù'])) out.push('san_phu_lan_rong');
  if (includesAny(items, ['đỏ bừng'])) out.push('do_bung_da');
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

function mapSkinHistory(items: readonly string[], comorbidities: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['mày đay mạn', 'mày đay cũ'])) out.push('may_day_man_tinh');
  if (includesAny(items, ['phù mạch tái diễn'])) out.push('phu_mach_tai_dien');
  if (includesAny(items, ['tế bào mast']) || comorbidities.includes('mastocytosis')) {
    out.push('roi_loan_te_bao_mast');
  }
  if (includesAny(items, ['viêm da cơ địa']) || comorbidities.includes('atopic_dermatitis')) {
    out.push('viem_da_co_dia');
  }
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

function mapRespSymptoms(items: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['rít thanh quản'])) out.push('tieng_rit_thanh_quan');
  if (includesAny(items, ['khó thở'])) out.push('kho_tho');
  if (includesAny(items, ['khò khè'])) out.push('tho_kho_khe');
  if (includesAny(items, ['nghẹn họng'])) out.push('nghen_hong');
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

function mapRespHistory(items: readonly string[], comorbidities: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['hen']) || comorbidities.includes('asthma')) out.push('hen_phe_quan');
  if (includesAny(items, ['copd', 'phổi tắc nghẽn']) || comorbidities.includes('copd')) out.push('copd');
  if (includesAny(items, ['viêm mũi']) || comorbidities.includes('allergic_rhinitis')) {
    out.push('viem_mui_di_ung');
  }
  if (includesAny(items, ['khác'])) out.push('khac');
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

function mapCardioSymptoms(items: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['ngất'])) out.push('ngat');
  if (includesAny(items, ['chóng mặt', 'xây xẩm'])) out.push('chong_mat');
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

function mapGiSymptoms(items: readonly string[]): string[] {
  const out: string[] = [];
  if (includesAny(items, ['nôn'])) out.push('non');
  if (includesAny(items, ['đau bụng quặn'])) out.push('dau_bung_quan_that');
  if (!out.length && includesAny(items, ['không có'])) out.push('khong_co');
  return out;
}

/**
 * Chuyển đổi dữ liệu nháp Nhánh A (mày đay cấp) sang mảng AnswerInput khớp cây câu hỏi `CAP_TU_KHAI`.
 * Tự động ánh xạ `option_value` → `question_option_id` theo template thực tế từ Backend.
 */
export function buildAcuteTemplateAnswers(
  template: TemplateLike,
  draft: PatientIntakeDraft,
): AnswerInput[] {
  const { acute, risk, classify } = draft;
  const answers: AnswerInput[] = [];

  const pushText = (questionId: string, raw: string | null | undefined) => {
    const q = findQuestion(template, questionId);
    const text = raw?.trim();
    if (!q || !text) return;
    answers.push({
      question_id: questionId,
      question_option_id: null,
      answer_text: text,
      answer_value: null,
    });
  };

  const pushRadio = (questionId: string, value: string | null | undefined, answerText?: string | null) => {
    const q = findQuestion(template, questionId);
    if (!q || !value) return;
    const optionId = optionIdFor(q, value);
    if (q.options?.length && !optionId) return;
    answers.push({
      question_id: questionId,
      question_option_id: optionId,
      answer_text: answerText?.trim() || null,
      answer_value: { value },
    });
  };

  const pushCheckbox = (questionId: string, values: string[]) => {
    const q = findQuestion(template, questionId);
    if (!q) return;
    const valid = filterValidOptionValues(q, values);
    if (!valid.length) return;
    answers.push({
      question_id: questionId,
      question_option_id: null,
      answer_text: null,
      answer_value: { value: valid },
    });
  };

  // A.1 Thời gian diễn biến
  const onsetText = [acute.onsetQuick, acute.onsetDate].filter((x) => Boolean(x?.trim())).join(' · ');
  pushText('CAP_A1_THOI_GIAN', onsetText);

  // A.2 Da
  pushCheckbox('CAP_A2_TRIEU_CHUNG', mapSkinSymptoms(acute.skin.symptoms));
  pushCheckbox('CAP_A2_TIEN_SU', mapSkinHistory(acute.skin.history, risk.comorbidities));
  pushRadio('CAP_A2_SO_VOI_THUONG_NGAY', acute.skin.vsUsual ? VS_USUAL_MAP[acute.skin.vsUsual] : null);
  if (classify.photos.length > 0 && findQuestion(template, 'CAP_A2_ANH')) {
    answers.push({
      question_id: 'CAP_A2_ANH',
      question_option_id: null,
      answer_text: null,
      answer_value: null,
    });
  }

  // A.3 Hô hấp
  pushCheckbox('CAP_A3_TRIEU_CHUNG', mapRespSymptoms(acute.respiratory.symptoms));
  pushCheckbox('CAP_A3_TIEN_SU', mapRespHistory(acute.respiratory.history, risk.comorbidities));
  pushRadio(
    'CAP_A3_SO_VOI_THUONG_NGAY',
    acute.respiratory.vsUsual ? VS_USUAL_MAP[acute.respiratory.vsUsual] : null,
  );

  // A.4 Tuần hoàn
  pushCheckbox('CAP_A4_TRIEU_CHUNG', mapCardioSymptoms(acute.cardiovascular.symptoms));
  const cardioHist = [
    ...acute.cardiovascular.history,
    ...(risk.comorbidities.includes('cardiovascular') ? ['Bệnh tim mạch'] : []),
    ...(risk.comorbidities.includes('recurrent_syncope') ? ['Ngất tái diễn'] : []),
  ];
  pushText('CAP_A4_TIEN_SU', Array.from(new Set(cardioHist)).join(', '));
  pushRadio(
    'CAP_A4_SO_VOI_THUONG_NGAY',
    acute.cardiovascular.vsUsual ? VS_USUAL_MAP[acute.cardiovascular.vsUsual] : null,
  );

  // A.5 Tiêu hóa
  pushCheckbox('CAP_A5_TRIEU_CHUNG', mapGiSymptoms(acute.gastrointestinal.symptoms));
  pushText('CAP_A5_TIEN_SU', acute.gastrointestinal.history.join(', '));
  pushRadio(
    'CAP_A5_SO_VOI_THUONG_NGAY',
    acute.gastrointestinal.vsUsual ? VS_USUAL_MAP[acute.gastrointestinal.vsUsual] : null,
  );

  // A.6 Nhiễm trùng gần đây
  pushText('CAP_A6_HO_HAP', formatTiming(acute.infections.respiratory));
  pushText('CAP_A6_TIET_NIEU', formatTiming(acute.infections.urinary));
  pushText('CAP_A6_DA', formatTiming(acute.infections.skin));
  pushText('CAP_A6_KHAC', acute.infectionOtherDetail);

  // A.7 Điều trị đã dùng
  if (acute.treatmentBeforeVisit) {
    pushRadio('CAP_A7_DA_DIEU_TRI', YES_NO_MAP[acute.treatmentBeforeVisit]);
    if (acute.treatmentBeforeVisit === 'yes') {
      pushText('CAP_A7_CHI_TIET', acute.treatmentDetails);
    }
  }

  // A.8 Tiền sử bản thân / dị ứng / phản vệ (ghi chú tổng hợp để bác sĩ xem trực tiếp trên phiếu)
  const historySummaryParts: string[] = [];
  if (risk.hasAllergyHistory === 'yes') {
    const details = [risk.foodAllergyDetail, risk.medicationAllergyDetail, risk.allergyHistoryDetail]
      .filter((x) => Boolean(x?.trim()))
      .join(', ');
    historySummaryParts.push(`Dị ứng: ${details || 'Có'}`);
  } else if (risk.hasAllergyHistory === 'no') {
    historySummaryParts.push('Dị ứng: Không');
  }
  if (risk.hasAnaphylaxisHistory === 'yes') {
    historySummaryParts.push(`Phản vệ: ${risk.anaphylaxisHistoryDetail.trim() || 'Có'}`);
  } else if (risk.hasAnaphylaxisHistory === 'no') {
    historySummaryParts.push('Phản vệ: Không');
  }
  const suspects = [
    risk.allergen.food.trim() ? `Thức ăn (${risk.allergen.food.trim()})` : '',
    risk.allergen.medication.trim() ? `Thuốc (${risk.allergen.medication.trim()})` : '',
    risk.allergen.insect.trim() ? `Côn trùng (${risk.allergen.insect.trim()})` : '',
    risk.allergen.other.trim() ? `Khác (${risk.allergen.other.trim()})` : '',
  ].filter(Boolean);
  if (suspects.length) {
    historySummaryParts.push(`Yếu tố nghi ngờ: ${suspects.join(', ')}`);
  }
  if (acute.selfHistoryNotes.trim()) {
    historySummaryParts.push(acute.selfHistoryNotes.trim());
  }
  pushText('CAP_A8_THOI_GIAN_KEO_DAI', historySummaryParts.join(' | '));

  // A.9 Tiền sử gia đình
  if (acute.familyHistoryHas) {
    pushRadio(
      'CAP_A9_TIEN_SU_GIA_DINH',
      YES_NO_MAP[acute.familyHistoryHas],
      acute.familyHistoryHas === 'yes' ? acute.familyHistoryDetail : null,
    );
  }

  return answers;
}
