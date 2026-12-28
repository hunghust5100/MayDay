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
