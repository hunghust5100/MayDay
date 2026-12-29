import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { URL, fileURLToPath, pathToFileURL } from 'node:url';

import {
  extractShowIfOptionValues,
  getFilledByLabel,
  getQuestionLabel,
  normalizeConditionRules,
  normalizeShowIfAnswer,
  questionTree,
} from '../src/features/dynamic-form/utils/tree.ts';
import { cleanQuestionDescription } from '../src/features/triage/utils/description.ts';
import {
  filterImageCapableAnswers,
  parseRecordAnswersToFormValues,
  questionVisible,
} from '../src/shared/utils/clinical-form.ts';
import { clearAllToasts, getToasts, toast } from '../src/shared/ui/toast/toast-store.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z]+$/i.test(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidate))) {
        return { url: pathToFileURL(fileURLToPath(candidate)).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { evaluateBranching } = await import('../src/features/dynamic-form/utils/branching.ts');

test('normalizeShowIfAnswer handles BE CAP_TU_KHAI { value }, MAN_TU_KHAI { in }, and builder { option_values } formats', () => {
  assert.deepEqual(normalizeShowIfAnswer({ value: 'co' }), { option_values: ['co'] });
  assert.deepEqual(normalizeShowIfAnswer({ in: ['san_phu', 'ca_hai'] }), { option_values: ['san_phu', 'ca_hai'] });
  assert.deepEqual(normalizeShowIfAnswer({ value: ['co', 'khac'] }), { option_values: ['co', 'khac'] });
  assert.deepEqual(normalizeShowIfAnswer({ option_values: ['YES'] }), { option_values: ['YES'] });
  assert.deepEqual(normalizeShowIfAnswer('{"value":"co"}'), { option_values: ['co'] });
  assert.deepEqual(normalizeShowIfAnswer('{"in":["khong_deu","tu_dung"]}'), {
    option_values: ['khong_deu', 'tu_dung'],
  });
  assert.deepEqual(normalizeShowIfAnswer(['a', 'b']), { option_values: ['a', 'b'] });
  assert.equal(normalizeShowIfAnswer(null), null);
  assert.equal(normalizeShowIfAnswer(''), null);
  assert.equal(normalizeShowIfAnswer({}), null);
  assert.deepEqual(extractShowIfOptionValues({ value: 'co' }), ['co']);
  assert.deepEqual(extractShowIfOptionValues({ in: ['san_phu', 'ca_hai'] }), ['san_phu', 'ca_hai']);
});

test('evaluateBranching resolves cross-section parent_question_id with { in } as used by MAN_TU_KHAI', () => {
  const template = {
    code_template: 'MAN_TU_KHAI',
    name: 'Mạn tự khai',
    version: '1.0',
    is_active: 1,
    created_at: '',
    updated_at: '',
    sections: [
      {
        section_id: 18,
        title: 'B.2',
        order: 2,
        is_required: 0,
        filled_by: 'patient',
        questions: [
          {
            question_id: 'MAN_B2_BIEU_HIEN',
            question_text: 'Biểu hiện',
            type_question: 'radio',
            order: 2,
            is_required: 0,
            allow_image: 0,
            options: [
              { id: 1, option_text: 'Sẩn phù', option_value: 'san_phu', order: 1, trigger_image_upload: 0 },
              { id: 2, option_text: 'Phù mạch', option_value: 'phu_mach', order: 2, trigger_image_upload: 0 },
              { id: 3, option_text: 'Cả hai', option_value: 'ca_hai', order: 3, trigger_image_upload: 0 },
            ],
          },
        ],
      },
      {
        section_id: 19,
        title: 'B.3',
        order: 3,
        is_required: 0,
        filled_by: 'patient',
        questions: [
          {
            question_id: 'MAN_B3_HIEN_TAI',
            parent_question_id: 'MAN_B2_BIEU_HIEN',
            question_text: 'Đang nổi sẩn phù?',
            type_question: 'radio',
            order: 1,
            is_required: 0,
            allow_image: 0,
            show_if_answer: { option_values: ['san_phu', 'ca_hai'] },
            options: [],
          },
        ],
      },
      {
        section_id: 20,
        title: 'B.4',
        order: 4,
        is_required: 0,
        filled_by: 'patient',
        questions: [
          {
            question_id: 'MAN_B4_VI_TRI',
            parent_question_id: 'MAN_B2_BIEU_HIEN',
            question_text: 'Vị trí phù mạch?',
            type_question: 'checkbox',
            order: 1,
            is_required: 0,
            allow_image: 0,
            show_if_answer: { option_values: ['phu_mach', 'ca_hai'] },
            options: [],
          },
        ],
      },
    ],
  };

  const whealOnly = evaluateBranching(template, { MAN_B2_BIEU_HIEN: 'san_phu' });
  assert.equal(whealOnly.visible.MAN_B3_HIEN_TAI, true);
  assert.equal(whealOnly.visible.MAN_B4_VI_TRI, false);

  const both = evaluateBranching(template, { MAN_B2_BIEU_HIEN: 'ca_hai' });
  assert.equal(both.visible.MAN_B3_HIEN_TAI, true);
  assert.equal(both.visible.MAN_B4_VI_TRI, true);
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

test('parseRecordAnswersToFormValues unwraps { value } objects, JSON strings, option IDs, and preserves branching', () => {
  const template = {
    code_template: 'MAN_TU_KHAI',
    name: 'Mạn tự khai',
    sections: [
      {
        section_id: '1',
        title: 'B.2',
        questions: [
          {
            question_id: 'Q_RADIO',
            question_text: 'Biểu hiện',
            type_question: 'radio',
            options: [
              { id: 10, option_text: 'Sẩn phù', option_value: 'san_phu' },
              { id: 11, option_text: 'Cả hai', option_value: 'ca_hai' },
            ],
          },
          {
            question_id: 'Q_RADIO_OPT_ONLY',
            question_text: 'Chọn qua option_id',
            type_question: 'radio',
            options: [{ id: 20, option_text: 'Có', option_value: 'co' }],
          },
          {
            question_id: 'Q_CHECKBOX',
            question_text: 'Hoàn cảnh',
            type_question: 'checkbox',
            parent_question_id: 'Q_RADIO',
            show_if_answer: { in: ['san_phu', 'ca_hai'] },
            options: [
              { id: 30, option_text: 'Ngẫu nhiên', option_value: 'ngau_nhien' },
              { id: 31, option_text: 'Lạnh', option_value: 'lanh', trigger_image_upload: 1 },
            ],
          },
          {
            question_id: 'Q_NUM',
            question_text: 'Số tuần',
            type_question: 'number',
          },
          {
            question_id: 'Q_TEXT',
            question_text: 'Ghi chú',
            type_question: 'text',
          },
          {
            question_id: 'Q_IMG',
            question_text: 'Ảnh tổn thương',
            type_question: 'image_upload',
            allow_image: 1,
          },
        ],
      },
    ],
  };

  const answers = [
    { id: 1, question_id: 'Q_RADIO', question_option_id: 11, answer_value: { value: 'ca_hai' }, answer_text: null },
    { id: 2, question_id: 'Q_RADIO_OPT_ONLY', question_option_id: 20, answer_value: null, answer_text: null },
    { id: 3, question_id: 'Q_CHECKBOX', question_option_id: null, answer_value: '{"value":["ngau_nhien","lanh"]}', answer_text: null },
    { id: 4, question_id: 'Q_NUM', question_option_id: null, answer_value: { value: '12' }, answer_text: null },
    { id: 5, question_id: 'Q_TEXT', question_option_id: null, answer_value: null, answer_text: 'Đỏ rát về tối' },
    { id: 6, question_id: 'Q_IMG', question_option_id: null, answer_value: null, answer_text: null },
  ];

  const values = parseRecordAnswersToFormValues(answers, template);
  assert.equal(values.Q_RADIO, 'ca_hai');
  assert.equal(values.Q_RADIO_OPT_ONLY, 'co');
  assert.deepEqual(values.Q_CHECKBOX, ['ngau_nhien', 'lanh']);
  assert.equal(values.Q_NUM, 12);
  assert.equal(values.Q_TEXT, 'Đỏ rát về tối');

  const allQ = template.sections[0].questions;
  assert.equal(questionVisible(allQ[2], values, allQ), true);

  const imageCandidates = filterImageCapableAnswers(answers, template);
  assert.deepEqual(
    imageCandidates.map((a) => a.question_id),
    ['Q_CHECKBOX', 'Q_IMG'],
  );
});
