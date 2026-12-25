import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allergyContext, allergyHistory, changeSuspect, chronicHistory,
  evaluateRiskScreen, familyHistory, historyIssue, triState,
} from '../src/features/patient-intake/rules/riskRules.ts';
import { latestLesionPhoto } from '../src/features/patient-intake/rules/lesionPhotos.ts';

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
