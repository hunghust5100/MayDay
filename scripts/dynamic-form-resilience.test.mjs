import assert from 'node:assert/strict';
import test from 'node:test';

import {
  extractShowIfOptionValues,
  getFilledByLabel,
  getQuestionLabel,
  normalizeConditionRules,
  normalizeShowIfAnswer,
  questionTree,
} from '../src/features/dynamic-form/utils/tree.ts';
import { cleanQuestionDescription } from '../src/features/triage/utils/description.ts';
import { clearAllToasts, getToasts, toast } from '../src/shared/ui/toast/toast-store.ts';

test('normalizeShowIfAnswer handles BE CAP_TU_KHAI { value } and builder { option_values } formats', () => {
  assert.deepEqual(normalizeShowIfAnswer({ value: 'co' }), { option_values: ['co'] });
  assert.deepEqual(normalizeShowIfAnswer({ value: ['co', 'khac'] }), { option_values: ['co', 'khac'] });
  assert.deepEqual(normalizeShowIfAnswer({ option_values: ['YES'] }), { option_values: ['YES'] });
  assert.deepEqual(normalizeShowIfAnswer('{"value":"co"}'), { option_values: ['co'] });
  assert.deepEqual(normalizeShowIfAnswer(['a', 'b']), { option_values: ['a', 'b'] });
  assert.equal(normalizeShowIfAnswer(null), null);
  assert.equal(normalizeShowIfAnswer(''), null);
  assert.equal(normalizeShowIfAnswer({}), null);
  assert.deepEqual(extractShowIfOptionValues({ value: 'co' }), ['co']);
});

test('normalizeConditionRules safely parses valid rules and drops malformed payloads', () => {
  assert.deepEqual(
    normalizeConditionRules({
      logic: 'OR',
      rules: [{ question_id: 'Q1', operator: 'eq', value: 'CSU' }],
    }),
    {
      logic: 'OR',
      rules: [{ question_id: 'Q1', operator: 'eq', value: 'CSU' }],
    },
  );
  assert.equal(normalizeConditionRules({ logic: 'AND', rules: null }), null);
  assert.equal(normalizeConditionRules('invalid-json'), null);
});

test('getQuestionLabel and getFilledByLabel support label/both and gracefully fallback for unknown enums', () => {
  assert.equal(getQuestionLabel('label'), 'Nhãn thông tin');
  assert.equal(getQuestionLabel('image_upload'), 'Ảnh');
  assert.equal(getQuestionLabel('future_type'), 'future_type');
  assert.equal(getFilledByLabel('patient'), 'Bệnh nhân');
  assert.equal(getFilledByLabel('both'), 'Bệnh nhân và bác sĩ');
  assert.equal(getFilledByLabel('custom_actor'), 'custom_actor');
});

test('questionTree handles CAP_TU_KHAI label and parent-child show_if_answer without throwing', () => {
  const items = questionTree([
    {
      question_id: 'CAP_A0_TU_VAN',
      question_text: 'Tư vấn ban đầu',
      type_question: 'label',
      order: 1,
      is_required: 0,
      allow_image: 0,
      options: [],
    },
    {
      question_id: 'CAP_A7_CO',
      question_text: 'Có yếu tố khởi phát không?',
      type_question: 'radio',
      order: 2,
      is_required: 1,
      allow_image: 0,
      options: [
        { id: 1, option_text: 'Có', option_value: 'co', order: 1, trigger_image_upload: 0 },
      ],
    },
    {
      question_id: 'CAP_A7_CHI_TIET',
      parent_question_id: 'CAP_A7_CO',
      question_text: 'Mô tả chi tiết',
      type_question: 'text',
      order: 3,
      is_required: 0,
      allow_image: 0,
      show_if_answer: { value: 'co' },
      options: [],
    },
  ]);

  assert.equal(items.length, 3);
  assert.equal(items[0].question.question_id, 'CAP_A0_TU_VAN');
  assert.equal(items[2].depth, 1);
  assert.deepEqual(extractShowIfOptionValues(items[2].question.show_if_answer), ['co']);
});

test('cleanQuestionDescription removes near-duplicate BE descriptions and preserves genuinely new info', () => {
  assert.equal(
    cleanQuestionDescription(
      'Khó thở, thở khò khè hoặc nghẹn họng',
      'Khó thở, thở khò khè hoặc cảm giác nghẹn họng.',
    ),
    undefined,
  );
  assert.equal(
    cleanQuestionDescription(
      'Đau bụng quặn hoặc nôn liên tục',
      'Đau bụng quặn hoặc nôn mửa liên tục.',
    ),
    undefined,
  );
  assert.equal(
    cleanQuestionDescription(
      'Khó thở cấp tính',
      'Bao gồm tiếng rít thanh quản, tím tái môi hoặc không nói trọn câu.',
    ),
    'Bao gồm tiếng rít thanh quản, tím tái môi hoặc không nói trọn câu.',
  );
});

test('toast store deduplicates rapid identical error toasts without remounting', () => {
  clearAllToasts();
  const id1 = toast.error('Không có kết nối mạng.');
  const id2 = toast.error('Không có kết nối mạng.');
  assert.equal(id1, id2);
  assert.equal(getToasts().length, 1);

  const id3 = toast.error('Sai mật khẩu.');
  assert.notEqual(id3, id1);
  assert.equal(getToasts().length, 1);
  clearAllToasts();
});
