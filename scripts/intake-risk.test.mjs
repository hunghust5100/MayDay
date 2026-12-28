import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allergyContext, allergyHistory, changeSuspect, chronicHistory,
  evaluateRiskScreen, familyHistory, historyIssue, triState,
} from '../src/features/patient-intake/rules/riskRules.ts';
import {
  buildAcuteTemplateAnswers,
  chronicSubgroupToPrimaryDiagnosis,
} from '../src/features/patient-intake/rules/acuteTemplateAnswers.ts';
import { buildChronicTemplateAnswers } from '../src/features/patient-intake/rules/chronicTemplateAnswers.ts';
import { latestLesionPhoto } from '../src/features/patient-intake/rules/lesionPhotos.ts';
import { questionVisible } from '../src/shared/utils/clinical-form.ts';

const empty = {
  allergen: { food: '', medication: '', insect: '', other: '' },
  hasAllergyHistory: 'no', hasAnaphylaxisHistory: 'no',
  allergyHistoryDetail: '', anaphylaxisHistoryDetail: '', comorbidities: [],
};

test('slide 6 shows all three reasons and does not warn on an empty history', () => {
  assert.equal(evaluateRiskScreen({ risk: empty }).isHighRisk, false);
  const risk = { ...empty, photoTrend: 'worse', hasAnaphylaxisHistory: 'yes',
    anaphylaxisHistoryDetail: 'Tôm', comorbidities: ['asthma'] };
  const { reasons } = evaluateRiskScreen({ risk });
  assert.equal(reasons.length, 3);
  assert.match(reasons.join(' '), /Tôm.*lan rộng.*hen/);
});

test('reactions stay separate and editing one suspect clears only its answer', () => {
  const allergen = { food: 'Tôm', medication: 'A', insect: 'Ong', other: 'B',
    reactions: { food: 'yes', medication: 'no', insect: 'unknown', other: 'yes' } };
  const ctx = allergyContext(allergen);
  assert.equal(ctx.previous_food_reaction, true);
  assert.equal(ctx.previous_medication_reaction, false);
  assert.equal(ctx.previous_insect_reaction, undefined);
  assert.equal(ctx.previous_other_trigger_reaction, true);
  const edited = changeSuspect(allergen, 'food', 'Cua');
  assert.ok(historyIssue({ ...empty, allergen: edited }));
  assert.equal(allergyContext(edited).previous_food_reaction, undefined);
  assert.equal(allergyContext(edited).previous_other_trigger_reaction, true);
});

test('missing answers and missing details are distinct from unknown', () => {
  assert.ok(historyIssue({ ...empty, hasAllergyHistory: null }));
  assert.ok(historyIssue({ ...empty, hasAnaphylaxisHistory: 'yes' }));
  assert.ok(historyIssue({ ...empty, hasAllergyHistory: 'yes' }));
  assert.equal(historyIssue({ ...empty, hasAllergyHistory: 'unknown' }), null);
});

test('B.7 does not turn suspected triggers or old details into confirmed allergies', () => {
  const risk = { ...empty, allergen: { ...empty.allergen, food: 'Tôm' }, foodAllergyDetail: 'Cua' };
  const negative = allergyHistory(chronicHistory(risk));
  assert.equal(negative.tien_su_di_ung, 'KHONG');
  assert.equal(negative.di_ung_thuc_an_ghi_ro, undefined);
  const positive = allergyHistory(chronicHistory({ ...risk, hasAllergyHistory: 'yes' }));
  assert.equal(positive.di_ung_thuc_an_ghi_ro, 'Cua');
  assert.equal(positive.tien_su_di_ung, 'CO');
  assert.equal(triState('unknown'), 'KHONG_RO');
  assert.equal(familyHistory('no', 'old').family_history, 'Khong');
});

test('pick newest lesion image regardless of list order, ignoring documents', () => {
  const photo = { file_type: 'image/jpeg', category: 'lesion', file_url: 'a', created_at: '2026-01-01' };
  const recent = { ...photo, created_at: '2026-02-01', category: 'follow_up_progress' };
  const newer = { ...photo, created_at: '2026-03-01' };
  assert.equal(latestLesionPhoto([photo, { ...newer, file_type: 'pdf' },
    { ...newer, category: 'prescription' }, recent, { ...newer, file_url: '' }]), recent);
  assert.equal(latestLesionPhoto([]), null);
});

test('show_if_answer supports { value } format used by CAP_TU_KHAI', () => {
  const parent = {
    question_id: 'CAP_A7_DA_DIEU_TRI',
    type_question: 'radio',
    question_text: 'Đã điều trị?',
    order: 1,
    is_required: 0,
    options: [
      { id: 56, option_value: 'co', option_text: 'Có', order: 1 },
      { id: 57, option_value: 'khong', option_text: 'Không', order: 2 },
    ],
  };
  const child = {
    question_id: 'CAP_A7_CHI_TIET',
    type_question: 'text',
    question_text: 'Chi tiết thuốc',
    order: 2,
    is_required: 0,
    parent_question_id: 'CAP_A7_DA_DIEU_TRI',
    show_if_answer: { value: 'co' },
  };
  assert.equal(questionVisible(child, { CAP_A7_DA_DIEU_TRI: 'co' }, [parent, child]), true);
  assert.equal(questionVisible(child, { CAP_A7_DA_DIEU_TRI: 'khong' }, [parent, child]), false);
});

test('buildAcuteTemplateAnswers maps CAP_TU_KHAI option IDs and chronic subgroup enum', () => {
  const template = {
    code_template: 'CAP_TU_KHAI',
    name: 'Test',
    version: '1.0',
    is_active: 1,
    sections: [
      {
        section_id: 1,
        title: 'A',
        order: 1,
        is_required: 0,
        filled_by: 'patient',
        questions: [
          { question_id: 'CAP_A1_THOI_GIAN', type_question: 'text', question_text: 't', order: 1, is_required: 0 },
          {
            question_id: 'CAP_A2_TRIEU_CHUNG',
            type_question: 'checkbox',
            question_text: 's',
            order: 2,
            is_required: 0,
            options: [
              { id: 19, option_value: 'phu_mach', option_text: 'Phù mạch', order: 1 },
              { id: 20, option_value: 'san_phu_lan_rong', option_text: 'Sẩn phù', order: 2 },
            ],
          },
          {
            question_id: 'CAP_A7_DA_DIEU_TRI',
            type_question: 'radio',
            question_text: 'd',
            order: 3,
            is_required: 0,
            options: [
              { id: 56, option_value: 'co', option_text: 'Có', order: 1 },
              { id: 57, option_value: 'khong', option_text: 'Không', order: 2 },
            ],
          },
          { question_id: 'CAP_A7_CHI_TIET', type_question: 'text', question_text: 'ct', order: 4, is_required: 0 },
          {
            question_id: 'CAP_A9_TIEN_SU_GIA_DINH',
            type_question: 'radio',
            question_text: 'gd',
            order: 5,
            is_required: 0,
            options: [
              { id: 59, option_value: 'co', option_text: 'Có', order: 1 },
              { id: 60, option_value: 'khong', option_text: 'Không', order: 2 },
            ],
          },
        ],
      },
    ],
  };

  const draft = {
    classify: { photos: [] },
    risk: { ...empty },
    acute: {
      onsetQuick: '2 ngày trước',
      onsetDate: '2026-12-26',
      skin: { symptoms: ['Sẩn phù lan rộng'], history: [], vsUsual: 'new' },
      respiratory: { symptoms: [], history: [], vsUsual: null },
      cardiovascular: { symptoms: [], history: [], vsUsual: null },
      gastrointestinal: { symptoms: [], history: [], vsUsual: null },
      infections: {},
      infectionOtherDetail: '',
      treatmentBeforeVisit: 'yes',
      treatmentDetails: 'Loratadine 10mg',
      selfHistoryNotes: '',
      familyHistoryHas: 'yes',
      familyHistoryDetail: 'Mẹ bị viêm mũi dị ứng',
    },
  };

  const answers = buildAcuteTemplateAnswers(template, draft);
  assert.equal(answers.find((a) => a.question_id === 'CAP_A1_THOI_GIAN')?.answer_text, '2 ngày trước · 2026-12-26');
  assert.deepEqual(answers.find((a) => a.question_id === 'CAP_A2_TRIEU_CHUNG')?.answer_value, {
    value: ['san_phu_lan_rong'],
  });
  const a7 = answers.find((a) => a.question_id === 'CAP_A7_DA_DIEU_TRI');
  assert.equal(a7?.question_option_id, 56);
  assert.deepEqual(a7?.answer_value, { value: 'co' });
  assert.equal(answers.find((a) => a.question_id === 'CAP_A7_CHI_TIET')?.answer_text, 'Loratadine 10mg');
  const a9 = answers.find((a) => a.question_id === 'CAP_A9_TIEN_SU_GIA_DINH');
  assert.equal(a9?.question_option_id, 59);
  assert.equal(a9?.answer_text, 'Mẹ bị viêm mũi dị ứng');

  assert.equal(chronicSubgroupToPrimaryDiagnosis('csu'), 'CSU');
  assert.equal(chronicSubgroupToPrimaryDiagnosis('cindu'), 'CIndU');
  assert.equal(chronicSubgroupToPrimaryDiagnosis('csu_cindu'), 'CSU + CIndU');
  assert.equal(chronicSubgroupToPrimaryDiagnosis('angioedema_only'), 'Phu mach don thuan');
});

test('questionVisible supports { in } format and buildChronicTemplateAnswers maps MAN_TU_KHAI sections B.1–B.8 & S', () => {
  const b2 = {
    question_id: 'MAN_B2_BIEU_HIEN',
    type_question: 'radio',
    question_text: 'Biểu hiện',
    order: 2,
    is_required: 0,
    options: [
      { id: 101, option_value: 'san_phu', option_text: 'Chỉ nổi sẩn phù', order: 1 },
      { id: 102, option_value: 'phu_mach', option_text: 'Chỉ phù mạch', order: 2 },
      { id: 103, option_value: 'ca_hai', option_text: 'Cả hai', order: 3 },
    ],
  };
  const b3 = {
    question_id: 'MAN_B3_HIEN_TAI',
    type_question: 'radio',
    question_text: 'Đang nổi sẩn phù?',
    order: 1,
    is_required: 0,
    parent_question_id: 'MAN_B2_BIEU_HIEN',
    show_if_answer: { in: ['san_phu', 'ca_hai'] },
    options: [
      { id: 104, option_value: 'co', option_text: 'Có', order: 1 },
      { id: 105, option_value: 'khong', option_text: 'Không', order: 2 },
    ],
  };
  assert.equal(questionVisible(b3, { MAN_B2_BIEU_HIEN: 'ca_hai' }, [b2, b3]), true);
  assert.equal(questionVisible(b3, { MAN_B2_BIEU_HIEN: 'phu_mach' }, [b2, b3]), false);

  const template = {
    sections: [
      {
        questions: [
          { question_id: 'MAN_B1_TUYEN_TRUOC' },
          { question_id: 'MAN_B2_SO_TUAN' },
          b2,
          b3,
          {
            question_id: 'MAN_B3_HOAN_CANH',
            options: [
              { id: 110, option_value: 'ngau_nhien', option_text: 'Ngẫu nhiên, không rõ nguyên nhân' },
              { id: 111, option_value: 'lanh', option_text: 'Tiếp xúc lạnh' },
            ],
          },
          {
            question_id: 'MAN_B3_DANG_KT',
            options: [{ id: 112, option_value: 'vong', option_text: 'Hình vòng (bờ rõ)' }],
          },
          {
            question_id: 'MAN_B4_VI_TRI',
            options: [{ id: 120, option_value: 'moi', option_text: 'Môi' }],
          },
          {
            question_id: 'MAN_B7_DI_UNG',
            options: [
              { id: 130, option_value: 'co', option_text: 'Có (ghi rõ)' },
              { id: 131, option_value: 'khong', option_text: 'Không' },
            ],
          },
          {
            question_id: 'MAN_S2_LOAI_TON_THUONG',
            options: [{ id: 140, option_value: 'ca_hai', option_text: 'Cả hai' }],
          },
          {
            question_id: 'MAN_S3_BENH_NEN',
            options: [{ id: 141, option_value: 'hen', option_text: 'Hen phế quản' }],
          },
        ],
      },
    ],
  };

  const draft = {
    classify: { lesionKind: 'both', photos: [], over6Weeks: true, whealDuration: '1_24h', branch: 'MAN' },
    risk: {
      ...empty,
      photoTrend: 'same',
      hasAllergyHistory: 'yes',
      foodAllergyDetail: 'Tôm biển',
      comorbidities: ['asthma'],
    },
    chronic: {
      b1PrevDiagnosis: 'Mày đay mạn tính',
      b1ClinicInitialDiagnosis: '',
      b2DurationWeeks: 14,
      b2Manifestation: 'both',
      b2FirstAppeared: 'wheal',
      b3CurrentWheal: 'yes',
      b3ReuseStep2Photo: true,
      b3NewPhotos: [],
      b3LocationType: 'generalized',
      b3LocationDetail: '',
      b3Triggers: ['ngau_nhien', 'Tiếp xúc lạnh'],
      b3TriggerOther: '',
      b3TriggerSpecificObject: '',
      b3MoreFrequent: 'equal',
      b3CardsNoMed: [{ id: '1', shape: 'vong', size: 'le_5mm', duration: '2_6h', commonTimes: ['sang'] }],
      b3CardsWithMed: [],
      b3AggravatingFactors: [],
      b4Contexts: [],
      b4OtherContext: '',
      b4Locations: ['Môi'],
      b4Side: 'bilateral',
      b4TotalEpisodes: 6,
      b4HospitalEpisodes: 1,
      b4DurationNoMed: null,
      b4DurationWithMed: null,
      b4DurationOrderNote: '',
      b4RecentWeekAngioedema: 'yes',
      b5HadPreviousEpisodes: 'yes',
      b5AgeAtOnset: 28,
      b5PreviousCount: 3,
      b5Course: 'intermittent',
      b5Hospitalized: 'no',
      b5HospitalizedCount: '',
      b5LastEpisodeAgo: '6 tháng',
      b5Notes: '',
      b6TreatedBefore: 'no',
      b6Drugs: [],
      b7Atopic: 'yes',
      b7Thyroid: 'no',
      b7Autoimmune: 'no',
      b7Allergy: 'yes',
      b7AllergyDetail: 'Tôm biển',
      b7Anaphylaxis: 'no',
      b7AnaphylaxisDetail: '',
      b7ChronicInfection: 'no',
      b7OtherDisease: 'no',
      b7OtherDiseaseDetail: '',
      b8FamilyHas: 'no',
      b8FamilyMembers: [],
    },
  };

  const answers = buildChronicTemplateAnswers(template, draft);
  assert.equal(answers.find((a) => a.question_id === 'MAN_B1_TUYEN_TRUOC')?.answer_text, 'Mày đay mạn tính');
  assert.equal(answers.find((a) => a.question_id === 'MAN_B2_SO_TUAN')?.answer_text, '14');
  assert.equal(answers.find((a) => a.question_id === 'MAN_B2_BIEU_HIEN')?.question_option_id, 103);
  assert.equal(answers.find((a) => a.question_id === 'MAN_B3_HIEN_TAI')?.question_option_id, 104);
  assert.deepEqual(answers.find((a) => a.question_id === 'MAN_B3_HOAN_CANH')?.answer_value, {
    value: ['ngau_nhien', 'lanh'],
  });
  assert.deepEqual(answers.find((a) => a.question_id === 'MAN_B3_DANG_KT')?.answer_value, {
    value: ['vong'],
  });
  assert.deepEqual(answers.find((a) => a.question_id === 'MAN_B4_VI_TRI')?.answer_value, {
    value: ['moi'],
  });
  assert.equal(answers.find((a) => a.question_id === 'MAN_B7_DI_UNG')?.question_option_id, 130);
  assert.equal(answers.find((a) => a.question_id === 'MAN_B7_DI_UNG')?.answer_text, 'Tôm biển');
  assert.equal(answers.find((a) => a.question_id === 'MAN_S2_LOAI_TON_THUONG')?.question_option_id, 140);
  assert.deepEqual(answers.find((a) => a.question_id === 'MAN_S3_BENH_NEN')?.answer_value, {
    value: ['hen'],
  });
});
