import type { AnswerInput } from '@/shared/types/clinical-form';

import type {
  LesionKind,
  PatientIntakeDraft,
  PhotoCompareTrend,
  SuspectKey,
  WhealDurationChoice,
  WhealMorphologyCard,
  YesNoUnknown,
} from '../types';
import type { TemplateLike } from './acuteTemplateAnswers';

function suspectReactionFor(
  allergen: PatientIntakeDraft['risk']['allergen'],
  key: SuspectKey,
): YesNoUnknown | null {
  return allergen.reactions?.[key] ?? allergen.previousSimilarReaction ?? null;
}

export const CHRONIC_TEMPLATE_CODE = 'MAN_TU_KHAI';

type TemplateQuestionLike = TemplateLike['sections'][number]['questions'][number];

const YES_NO_MAP: Record<YesNoUnknown, string> = {
  yes: 'co',
  no: 'khong',
  unknown: 'khong_ro',
};

const LESION_KIND_MAP: Record<LesionKind, string> = {
  wheal: 'san_phu',
  angioedema: 'phu_mach',
  both: 'ca_hai',
};

const WHEAL_DURATION_MAP: Record<WhealDurationChoice, string> = {
  lt_1h: 'duoi_1h',
  '1_24h': '1_24h',
  gt_24h: 'tren_24h',
};

const PHOTO_TREND_MAP: Record<PhotoCompareTrend, string> = {
  better: 'do_hon',
  same: 'khong_doi',
  worse: 'lan_rong',
};

const COMORBIDITY_TO_MAN: Record<string, string> = {
  asthma: 'hen',
  copd: 'copd',
  allergic_rhinitis: 'viemmui',
  cardiovascular: 'timmach',
  recurrent_syncope: 'ngat',
  mastocytosis: 'mast',
  atopic_dermatitis: 'ad',
};

const LOCATION_TYPE_MAP = {
  generalized: 'khap_co_the',
  specific: 'dac_biet',
  unknown: 'khong_ro',
} as const;

const MORE_FREQUENT_MAP = {
  spontaneous: 'ngau_nhien',
  inducible: 'kich_thich',
  equal: 'tuong_duong',
} as const;

const SIDE_MAP = {
  unilateral: 'mot_ben',
  bilateral: 'hai_ben',
} as const;

const COURSE_MAP = {
  continuous: 'lien_tuc',
  intermittent: 'tung_dot',
} as const;

const TIME_LEGACY_MAP: Record<string, string> = {
  morning: 'sang',
  afternoon: 'chieu',
  night: 'dem',
};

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

function normalizeStr(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

/**
 * Resolve giá trị từ UI (có thể là `option_value` trực tiếp từ template hoặc nhãn văn bản từ bản nháp cũ)
 * về đúng `option_value` hợp lệ trong cây mẫu phiếu `MAN_TU_KHAI`.
 */
function resolveOptionValue(
  question: TemplateQuestionLike | undefined,
  raw: string | null | undefined,
): string | null {
  if (!question || !raw?.trim()) return null;
  const trimmed = raw.trim();
  const opts = question.options ?? [];
  const exactVal = opts.find((o) => o.option_value === trimmed);
  if (exactVal) return exactVal.option_value;

  const norm = normalizeStr(trimmed);
  for (const opt of opts) {
    const optText = (opt as { option_text?: string }).option_text;
    if (optText && normalizeStr(optText) === norm) return opt.option_value;
  }
  for (const opt of opts) {
    const optText = (opt as { option_text?: string }).option_text;
    if (optText && (normalizeStr(optText).includes(norm) || norm.includes(normalizeStr(optText)))) {
      return opt.option_value;
    }
  }
  return null;
}

function resolveMultiValues(
  question: TemplateQuestionLike | undefined,
  items: readonly string[],
  extraMapper?: (raw: string) => string | null,
): string[] {
  if (!question) return [];
  const out: string[] = [];
  for (const raw of items) {
    const resolved =
      resolveOptionValue(question, raw) ??
      (extraMapper ? resolveOptionValue(question, extraMapper(raw)) : null);
    if (resolved) out.push(resolved);
  }
  return Array.from(new Set(out));
}

function mapLegacyDurationToManB3(raw: string): string | null {
  const n = normalizeStr(raw);
  if (!n) return null;
  if (n.includes('< 1') || n.includes('<1') || n.includes('duoi 1')) return 'lt1h';
  if (n.includes('1-2') || n.includes('1–2')) return '1_2h';
  if (n.includes('2-6') || n.includes('2–6')) return '2_6h';
  if (n.includes('6-12') || n.includes('6–12')) return '6_12h';
  if (n.includes('12-24') || n.includes('12–24')) return '12_24h';
  if (n.includes('> 24') || n.includes('>24') || n.includes('tren 24')) return 'gt24h';
  return null;
}

function mapLegacyDurationToManB4(raw: string): string | null {
  const n = normalizeStr(raw);
  if (!n) return null;
  if (n.includes('<1') || n.includes('< 1')) return 'd1';
  if (n.includes('1-6') || n.includes('1–6')) return 'd2';
  if (n.includes('6-12') || n.includes('6–12')) return 'd3';
  if (n.includes('12-24') || n.includes('12–24')) return 'd4';
  if (n.includes('24-48') || n.includes('24–48')) return 'd5';
  if (n.includes('48-72') || n.includes('48–72')) return 'd6';
  if (n.includes('>72') || n.includes('>48') || n.includes('> 72')) return 'd7';
  if (n.includes('khong xuat hien')) return 'khong_xuat_hien';
  if (n.includes('khong ro')) return 'khong_ro';
  return null;
}

function mapLegacyShape(raw: string): string | null {
  const n = normalizeStr(raw);
  if (!n) return null;
  if (n.includes('khong xuat hien')) return 'khong_xuat_hien';
  if (n.includes('vong')) return 'vong';
  if (n.includes('dut doan')) return 'dut_doan';
  if (n.includes('ban do')) return 'ban_do';
  if (n.includes('tron')) return 'tron';
  if (n.includes('dat san')) return 'dat_san';
  if (n.includes('cham')) return 'cham';
  if (n.includes('halo')) return 'halo';
  if (n.includes('dai')) return 'dai';
  return null;
}

/**
 * Chuyển đổi toàn bộ bản nháp Nhánh B (mày đay mạn) + phần Sàng lọc Bước 2–3
 * sang mảng `AnswerInput[]` khớp 100% cây câu hỏi `MAN_TU_KHAI` (71 câu) trên Backend.
 */
export function buildChronicTemplateAnswers(
  template: TemplateLike,
  draft: PatientIntakeDraft,
): AnswerInput[] {
  const { chronic, classify, risk } = draft;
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

  const pushNumber = (questionId: string, raw: number | string | null | undefined) => {
    const q = findQuestion(template, questionId);
    if (!q || raw === null || raw === undefined || raw === '') return;
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    answers.push({
      question_id: questionId,
      question_option_id: null,
      answer_text: String(num),
      answer_value: { value: num },
    });
  };

  const pushRadio = (
    questionId: string,
    rawValue: string | null | undefined,
    answerText?: string | null,
    extraMapper?: (raw: string) => string | null,
  ) => {
    const q = findQuestion(template, questionId);
    if (!q || !rawValue?.trim()) return;
    const resolved =
      resolveOptionValue(q, rawValue) ??
      (extraMapper ? resolveOptionValue(q, extraMapper(rawValue)) : null);
    if (!resolved) return;
    const optionId = optionIdFor(q, resolved);
    if (q.options?.length && !optionId) return;
    answers.push({
      question_id: questionId,
      question_option_id: optionId,
      answer_text: answerText?.trim() || null,
      answer_value: { value: resolved },
    });
  };

  const pushCheckbox = (
    questionId: string,
    items: readonly string[],
    answerText?: string | null,
    extraMapper?: (raw: string) => string | null,
  ) => {
    const q = findQuestion(template, questionId);
    if (!q) return;
    const valid = resolveMultiValues(q, items, extraMapper);
    if (!valid.length) return;
    answers.push({
      question_id: questionId,
      question_option_id: null,
      answer_text: answerText?.trim() || null,
      answer_value: { value: valid },
    });
  };

  const pushImagePlaceholder = (questionId: string) => {
    if (!findQuestion(template, questionId)) return;
    answers.push({
      question_id: questionId,
      question_option_id: null,
      answer_text: null,
      answer_value: null,
    });
  };

  const manifestation = chronic.b2Manifestation ?? classify.lesionKind;
  const hasWheal = manifestation === 'wheal' || manifestation === 'both';
  const hasAngioedema = manifestation === 'angioedema' || manifestation === 'both';

  // B.1 Chẩn đoán trước khi đến khám
  pushText('MAN_B1_TUYEN_TRUOC', chronic.b1PrevDiagnosis);
  pushText('MAN_B1_PHONG_KHAM', chronic.b1ClinicInitialDiagnosis);

  // B.2 Thời gian & biểu hiện bệnh
  pushNumber('MAN_B2_SO_TUAN', chronic.b2DurationWeeks);
  if (manifestation) {
    pushRadio('MAN_B2_BIEU_HIEN', LESION_KIND_MAP[manifestation]);
  }

  // B.3 Đặc điểm sẩn phù (chỉ gửi khi có sẩn phù hoặc cả hai)
  if (hasWheal) {
    if (chronic.b3CurrentWheal) {
      pushRadio('MAN_B3_HIEN_TAI', chronic.b3CurrentWheal === 'yes' ? 'co' : 'khong');
    }
    const b3PhotosCount =
      classify.photos.length + (chronic.b3ReuseStep2Photo ? 0 : chronic.b3NewPhotos.length);
    if (b3PhotosCount > 0) {
      pushImagePlaceholder('MAN_B3_ANH');
    }
    if (chronic.b3LocationType) {
      pushRadio(
        'MAN_B3_VI_TRI',
        LOCATION_TYPE_MAP[chronic.b3LocationType],
        chronic.b3LocationType === 'specific' ? chronic.b3LocationDetail : null,
      );
    }
    const b3TriggerExtra = [chronic.b3TriggerSpecificObject, chronic.b3TriggerOther]
      .filter((s) => Boolean(s?.trim()))
      .join(' · ');
    pushCheckbox(
      'MAN_B3_HOAN_CANH',
      chronic.b3Triggers,
      b3TriggerExtra || null,
      (raw) => (raw === 'spontaneous' ? 'ngau_nhien' : null),
    );
    if (chronic.b3MoreFrequent) {
      pushRadio('MAN_B3_UU_THE', MORE_FREQUENT_MAP[chronic.b3MoreFrequent]);
    }

    const pushMorphology = (
      cards: readonly WhealMorphologyCard[],
      suffix: 'KT' | 'CT',
    ) => {
      const shapes = cards.map((c) => c.shape).filter((s) => Boolean(s?.trim()));
      const rawShapesNote = shapes.join(', ');
      pushCheckbox(
        `MAN_B3_DANG_${suffix}`,
        shapes,
        rawShapesNote || null,
        mapLegacyShape,
      );
      const firstSize = cards.find((c) => c.size)?.size;
      if (firstSize) {
        pushRadio(`MAN_B3_KICH_THUOC_${suffix}`, firstSize === 'le_5mm' ? 'le5' : 'gt5');
      }
      const firstDuration = cards.find((c) => c.duration.trim())?.duration;
      if (firstDuration) {
        pushRadio(
          `MAN_B3_TON_TAI_${suffix}`,
          firstDuration,
          null,
          mapLegacyDurationToManB3,
        );
      }
      const times = cards.flatMap((c) => c.commonTimes);
      pushCheckbox(
        `MAN_B3_THOI_DIEM_${suffix}`,
        times,
        null,
        (raw) => TIME_LEGACY_MAP[raw] ?? null,
      );
    };

    pushMorphology(chronic.b3CardsNoMed, 'KT');
    pushMorphology(chronic.b3CardsWithMed, 'CT');
    pushCheckbox('MAN_B3_YEU_TO_NANG', chronic.b3AggravatingFactors);
  }

  // B.4 Đặc điểm phù mạch (chỉ gửi khi có phù mạch hoặc cả hai)
  if (hasAngioedema) {
    pushRadio('MAN_B4_TRONG_DOT', 'co');
    if (classify.photos.length > 0 && !hasWheal) {
      pushImagePlaceholder('MAN_B4_ANH');
    }
    pushCheckbox('MAN_B4_HOAN_CANH', chronic.b4Contexts, chronic.b4OtherContext || null);
    pushCheckbox('MAN_B4_VI_TRI', chronic.b4Locations);
    if (chronic.b4Side) {
      pushRadio('MAN_B4_BEN', SIDE_MAP[chronic.b4Side]);
    }
    pushNumber('MAN_B4_SO_LAN', chronic.b4TotalEpisodes);
    pushNumber('MAN_B4_SO_LAN_NANG', chronic.b4HospitalEpisodes);
    if (chronic.b4DurationNoMed) {
      pushRadio(
        'MAN_B4_TON_TAI_KT',
        chronic.b4DurationNoMed,
        null,
        mapLegacyDurationToManB4,
      );
    }
    if (chronic.b4DurationWithMed) {
      pushRadio(
        'MAN_B4_TON_TAI_CT',
        chronic.b4DurationWithMed,
        null,
        mapLegacyDurationToManB4,
      );
    }
    if (manifestation === 'both') {
      const orderVals: string[] = [];
      if (chronic.b2FirstAppeared === 'wheal') orderVals.push('san_phu_truoc');
      else if (chronic.b2FirstAppeared === 'angioedema') orderVals.push('phu_mach_truoc');
      else if (chronic.b2FirstAppeared === 'simultaneous') orderVals.push('dong_thoi');
      if (chronic.b4DurationOrderNote.trim()) {
        orderVals.push(chronic.b4DurationOrderNote.trim());
      }
      pushCheckbox('MAN_B4_THU_TU', orderVals);
    }
    if (chronic.b4RecentWeekAngioedema === 'yes' || chronic.b4RecentWeekAngioedema === 'no') {
      pushRadio('MAN_B4_1_TUAN', chronic.b4RecentWeekAngioedema === 'yes' ? 'co' : 'khong');
    }
  }

  // B.5 Các đợt bệnh trước đây
  if (chronic.b5HadPreviousEpisodes) {
    pushRadio('MAN_B5_TUNG_CO', YES_NO_MAP[chronic.b5HadPreviousEpisodes]);
    if (chronic.b5HadPreviousEpisodes === 'yes') {
      pushNumber('MAN_B5_TUOI', chronic.b5AgeAtOnset);
      pushNumber('MAN_B5_SO_DOT', chronic.b5PreviousCount);
    }
  }
  if (chronic.b5Course) {
    pushRadio('MAN_B5_KIEU', COURSE_MAP[chronic.b5Course]);
  }
  if (manifestation) {
    pushCheckbox('MAN_B5_BIEU_HIEN', [LESION_KIND_MAP[manifestation]]);
  }
  if (chronic.b5Hospitalized) {
    pushRadio('MAN_B5_NHAP_VIEN', YES_NO_MAP[chronic.b5Hospitalized]);
    if (chronic.b5Hospitalized === 'yes') {
      pushNumber('MAN_B5_SO_LAN_NV', chronic.b5HospitalizedCount);
    }
  }
  pushText('MAN_B5_CACH_DAY', chronic.b5LastEpisodeAgo);
  pushText('MAN_B5_MO_TA', chronic.b5Notes);

  // B.6 Thuốc đã dùng trước khám
  if (chronic.b6TreatedBefore) {
    pushRadio('MAN_B6_DA_DIEU_TRI', YES_NO_MAP[chronic.b6TreatedBefore]);
    if (chronic.b6TreatedBefore === 'yes') {
      const adherenceLabel = { regular: 'Đều', irregular: 'Không đều', unknown: 'Không rõ' };
      const responseLabel = { resolved: 'Hết hẳn', partial: 'Đỡ một phần', none: 'Không đỡ' };
      const summary = chronic.b6Drugs
        .map((d) =>
          [
            d.name.trim(),
            d.dosage.trim() ? `Liều: ${d.dosage.trim()}` : '',
            d.duration.trim() ? `Thời gian: ${d.duration.trim()}` : '',
            d.adherence ? `Tuân thủ: ${adherenceLabel[d.adherence]}` : '',
            d.response ? `Đáp ứng: ${responseLabel[d.response]}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        )
        .filter(Boolean)
        .join('\n');
      pushText('MAN_B6_CHI_TIET', summary);
      if (chronic.b6Drugs.some((d) => Boolean(d.photo))) {
        pushImagePlaceholder('MAN_B6_ANH_THUOC');
      }
    }
  }

  // B.7 Tiền sử bản thân
  if (chronic.b7Atopic) {
    const atopicDetail = risk.comorbidities
      .filter((c) => ['asthma', 'allergic_rhinitis', 'atopic_dermatitis'].includes(c))
      .join(', ');
    pushRadio('MAN_B7_CO_DIA', YES_NO_MAP[chronic.b7Atopic], chronic.b7Atopic === 'yes' ? atopicDetail || null : null);
  }
  if (chronic.b7Thyroid) {
    pushRadio('MAN_B7_TUYEN_GIAP', YES_NO_MAP[chronic.b7Thyroid], chronic.b7Thyroid === 'yes' ? chronic.b7ThyroidDetail : null);
  }
  if (chronic.b7Autoimmune) {
    pushRadio('MAN_B7_TU_MIEN', YES_NO_MAP[chronic.b7Autoimmune], chronic.b7Autoimmune === 'yes' ? chronic.b7AutoimmuneDetail : null);
  }
  if (chronic.b7Allergy) {
    const allergyDetail = [
      chronic.b7FoodAllergyDetail,
      chronic.b7MedicationAllergyDetail,
      chronic.b7AllergyDetail,
    ]
      .filter((x) => Boolean(x?.trim()))
      .join(', ');
    pushRadio('MAN_B7_DI_UNG', YES_NO_MAP[chronic.b7Allergy], chronic.b7Allergy === 'yes' ? allergyDetail : null);
  }
  if (chronic.b7Anaphylaxis) {
    pushRadio('MAN_B7_PHAN_VE', YES_NO_MAP[chronic.b7Anaphylaxis], chronic.b7Anaphylaxis === 'yes' ? chronic.b7AnaphylaxisDetail : null);
  }
  if (chronic.b7ChronicInfection) {
    pushRadio(
      'MAN_B7_VIEM_NHIEM_MAN',
      YES_NO_MAP[chronic.b7ChronicInfection],
      chronic.b7ChronicInfection === 'yes' ? chronic.b7ChronicInfectionDetail : null,
    );
  }
  if (chronic.b7OtherDisease) {
    pushRadio('MAN_B7_BENH_KHAC', YES_NO_MAP[chronic.b7OtherDisease], chronic.b7OtherDisease === 'yes' ? chronic.b7OtherDiseaseDetail : null);
  }

  // B.8 Tiền sử gia đình
  if (chronic.b8FamilyHas) {
    pushRadio('MAN_B8_CO', YES_NO_MAP[chronic.b8FamilyHas]);
    if (chronic.b8FamilyHas === 'yes') {
      const famText = chronic.b8FamilyMembers
        .map((m) => [m.relation, m.condition, m.note].map((x) => x.trim()).filter(Boolean).join(' — '))
        .filter(Boolean)
        .join('\n');
      pushText('MAN_B8_GHI_RO', famText);
    }
  }

  // S. Sàng lọc ban đầu (từ Bước 2 & Bước 3 app)
  if (classify.lesionKind) {
    pushRadio('MAN_S2_LOAI_TON_THUONG', LESION_KIND_MAP[classify.lesionKind]);
  }
  if (classify.whealDuration) {
    pushRadio('MAN_S2_THOI_GIAN_TON_TAI', WHEAL_DURATION_MAP[classify.whealDuration]);
  }
  if (risk.photoTrend) {
    pushRadio('MAN_S3_SO_SANH_ANH', PHOTO_TREND_MAP[risk.photoTrend]);
  }

  const suspectPairs: { key: SuspectKey; textQ: string; puQ: string }[] = [
    { key: 'food', textQ: 'MAN_S3_THUC_AN', puQ: 'MAN_S3_THUC_AN_PU' },
    { key: 'medication', textQ: 'MAN_S3_THUOC', puQ: 'MAN_S3_THUOC_PU' },
    { key: 'insect', textQ: 'MAN_S3_CON_TRUNG', puQ: 'MAN_S3_CON_TRUNG_PU' },
    { key: 'other', textQ: 'MAN_S3_KHAC', puQ: 'MAN_S3_KHAC_PU' },
  ];
  for (const pair of suspectPairs) {
    const val = risk.allergen[pair.key]?.trim();
    if (val) {
      pushText(pair.textQ, val);
      const react = suspectReactionFor(risk.allergen, pair.key);
      if (react) pushRadio(pair.puQ, YES_NO_MAP[react]);
    }
  }
  if (risk.hasAnaphylaxisHistory === 'yes' || risk.hasAnaphylaxisHistory === 'no') {
    pushRadio(
      'MAN_S3_PHAN_VE',
      risk.hasAnaphylaxisHistory === 'yes' ? 'co' : 'khong',
      risk.hasAnaphylaxisHistory === 'yes' ? risk.anaphylaxisHistoryDetail : null,
    );
  }
  if (risk.comorbidities.length > 0) {
    const mappedComorbs = risk.comorbidities
      .map((c) => COMORBIDITY_TO_MAN[c] ?? c)
      .filter(Boolean);
    pushCheckbox('MAN_S3_BENH_NEN', mappedComorbs);
  }

  return answers;
}
