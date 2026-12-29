import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const cjsRequire = Module.createRequire(import.meta.url);
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return origResolve.call(
    this,
    request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request,
    ...args,
  );
};

for (const ext of ['.ts', '.tsx']) {
  cjsRequire.extensions[ext] = (mod, filename) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    mod._compile(outputText, filename);
  };
}

const memoryStore = new Map();
const origLoad = Module._load;
Module._load = function (request, parent, ...args) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'web', select: (obj) => obj?.web ?? obj?.default },
      View: 'View',
    };
  }
  if (request === '@/core/auth') {
    const roles = cjsRequire('../src/core/auth/roles.ts');
    const sess = cjsRequire('../src/core/auth/session.ts');
    return { ...roles, ...sess };
  }
  if (request === '@/core/api') {
    const client = cjsRequire('../src/core/api/client.ts');
    const errors = cjsRequire('../src/core/api/errors.ts');
    const mediaUrl = cjsRequire('../src/core/api/media-url.ts');
    return {
      ...client,
      ...errors,
      ...mediaUrl,
      queryClient: { invalidateQueries: async () => {} },
    };
  }
  if (request === '@/core/providers/connectivity') {
    return { canAttemptNetworkRequest: async () => true, markOnline: () => {} };
  }
  if (request === '@/core/config') {
    return { env: { apiUrl: 'http://mock.mayday.local/api/v1', apiTimeout: 10000, pageSize: 20 } };
  }
  if (request === '@/core/storage') {
    return {
      STORAGE_KEYS: { accessToken: 't', refreshToken: 'rt', sessionUser: 'u' },
      secureStorage: {
        get: async (k) => memoryStore.get(k) ?? null,
        getJSON: async (k) => (memoryStore.has(k) ? JSON.parse(memoryStore.get(k)) : null),
        set: async (k, v) => void memoryStore.set(k, v),
        setJSON: async (k, v) => void memoryStore.set(k, JSON.stringify(v)),
        remove: async (k) => void memoryStore.delete(k),
      },
    };
  }
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async (k) => memoryStore.get(k) ?? null,
      setItemAsync: async (k, v) => void memoryStore.set(k, v),
      deleteItemAsync: async (k) => void memoryStore.delete(k),
    };
  }
  if (request === '@/shared/ui') {
    return {
      toast: { error: () => {}, success: () => {}, warning: () => {}, info: () => {} },
    };
  }
  if (request === './AttachmentPicker' && parent?.filename?.includes('QuestionImageField')) {
    return {
      AttachmentPicker: (props) => ({ type: 'AttachmentPicker', props }),
    };
  }
  if (request === '@/features/dynamic-form') {
    return {
      templatesApi: cjsRequire('../src/features/dynamic-form/api/templates-api.ts').templatesApi,
    };
  }
  if (request === '@/features/media') {
    return {
      mediaApi: cjsRequire('../src/features/media/api/media-api.ts').mediaApi,
      ...cjsRequire('../src/features/media/api/answer-images.ts'),
    };
  }
  if (request === '@/features/medical-records') {
    return {
      recordsApi: cjsRequire('../src/features/medical-records/api/records-api.ts').recordsApi,
      ...cjsRequire('../src/features/medical-records/utils/patient-labels.ts'),
    };
  }
  return origLoad.call(this, request, parent, ...args);
};

const { session } = cjsRequire('../src/core/auth/session.ts');
const { extractFieldErrors } = cjsRequire('../src/core/api/client.ts');
const { rules } = cjsRequire('../src/shared/form/schemas.ts');
const {
  filterImageCapableAnswers,
  parseRecordAnswersToFormValues,
  questionVisible,
} = cjsRequire('../src/shared/utils/clinical-form.ts');
const { triageApi } = cjsRequire('../src/features/triage/api/triage-api.ts');
const {
  IntakeRecordConflictError,
  submitAcuteIntake,
  submitChronicIntake,
} = cjsRequire('../src/features/patient-intake/api/submitIntake.ts');
const { recordsApi } = cjsRequire('../src/features/medical-records/api/records-api.ts');
const { saveRecordImages } = cjsRequire('../src/features/medical-records/api/record-media.ts');
const {
  getPatientRecordDescription,
  getPatientRecordTitle,
} = cjsRequire('../src/features/medical-records/utils/patient-labels.ts');
const { mediaApi } = cjsRequire('../src/features/media/api/media-api.ts');
const { QuestionImageField } = cjsRequire('../src/features/media/components/QuestionImageField.tsx');
const { examsApi } = cjsRequire('../src/features/exams/api/exams-api.ts');
const { saveSection } = cjsRequire('../src/features/exams/api/consultation.ts');
const { prescriptionsApi } = cjsRequire('../src/features/prescriptions/api/prescriptions-api.ts');

function makeJwt() {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const payload = Buffer.from(JSON.stringify({ sub: '1', exp })).toString('base64url');
  return `${header}.${payload}.sig`;
}

function jsonResp(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' }),
  };
}

const MAN_TEMPLATE = {
  code_template: 'MAN_TU_KHAI',
  name: 'Phiếu tự khai mày đay mạn tính',
  version: '1.0',
  is_active: true,
  sections: [
    {
      section_id: 18,
      title: 'B.1–B.2 Khởi phát & Biểu hiện',
      order: 1,
      is_required: false,
      filled_by: 'patient',
      questions: [
        {
          question_id: 'MAN_B1_TUYEN_TRUOC',
          question_text: 'Chẩn đoán tuyến trước',
          type_question: 'text',
          order: 1,
          is_required: false,
          allow_image: false,
          options: [],
        },
        {
          question_id: 'MAN_B2_SO_TUAN',
          question_text: 'Số tuần khởi phát',
          type_question: 'number',
          order: 2,
          is_required: false,
          allow_image: false,
          options: [],
        },
        {
          question_id: 'MAN_B2_BIEU_HIEN',
          question_text: 'Biểu hiện trong quá trình bệnh',
          type_question: 'radio',
          order: 3,
          is_required: false,
          allow_image: false,
          options: [
            { id: 101, option_text: 'Chỉ sẩn phù', option_value: 'san_phu', order: 1, trigger_image_upload: false },
            { id: 102, option_text: 'Chỉ phù mạch', option_value: 'phu_mach', order: 2, trigger_image_upload: false },
            { id: 103, option_text: 'Cả hai', option_value: 'ca_hai', order: 3, trigger_image_upload: false },
          ],
        },
      ],
    },
    {
      section_id: 19,
      title: 'B.3 Sẩn phù',
      order: 2,
      is_required: false,
      filled_by: 'patient',
      questions: [
        {
          question_id: 'MAN_B3_HIEN_TAI',
          parent_question_id: 'MAN_B2_BIEU_HIEN',
          show_if_answer: { in: ['san_phu', 'ca_hai'] },
          question_text: 'Hiện tại có sẩn phù không?',
          type_question: 'radio',
          order: 1,
          is_required: false,
          allow_image: false,
          options: [
            { id: 104, option_text: 'Có', option_value: 'co', order: 1, trigger_image_upload: false },
            { id: 105, option_text: 'Không', option_value: 'khong', order: 2, trigger_image_upload: false },
          ],
        },
        {
          question_id: 'MAN_B3_HOAN_CANH',
          parent_question_id: 'MAN_B2_BIEU_HIEN',
          show_if_answer: { in: ['san_phu', 'ca_hai'] },
          question_text: 'Hoàn cảnh xuất hiện sẩn phù',
          type_question: 'checkbox',
          order: 2,
          is_required: false,
          allow_image: false,
          options: [
            { id: 110, option_text: 'Ngẫu nhiên, không rõ nguyên nhân', option_value: 'ngau_nhien', order: 1, trigger_image_upload: false },
            { id: 111, option_text: 'Tiếp xúc lạnh', option_value: 'lanh', order: 2, trigger_image_upload: false },
          ],
        },
        {
          question_id: 'MAN_B3_ANH',
          parent_question_id: 'MAN_B2_BIEU_HIEN',
          show_if_answer: { in: ['san_phu', 'ca_hai'] },
          question_text: 'Ảnh sẩn phù',
          type_question: 'image_upload',
          order: 3,
          is_required: false,
          allow_image: true,
          options: [],
        },
      ],
    },
    {
      section_id: 20,
      title: 'B.6 Thuốc đã dùng',
      order: 3,
      is_required: false,
      filled_by: 'patient',
      questions: [
        {
          question_id: 'MAN_B6_ANH_THUOC',
          question_text: 'Ảnh vỏ thuốc',
          type_question: 'image_upload',
          order: 1,
          is_required: false,
          allow_image: true,
          options: [],
        },
      ],
    },
  ],
};

const CAP_TEMPLATE = {
  code_template: 'CAP_TU_KHAI',
  name: 'Phiếu tự khai mày đay cấp',
  version: '1.0',
  is_active: true,
  sections: [
    {
      section_id: 30,
      title: 'A.1–A.7 Cấp tính',
      order: 1,
      is_required: false,
      filled_by: 'patient',
      questions: [
        {
          question_id: 'CAP_A1_THOI_GIAN',
          question_text: 'Thời gian khởi phát',
          type_question: 'text',
          order: 1,
          is_required: false,
          allow_image: false,
          options: [],
        },
        {
          question_id: 'CAP_A2_ANH',
          question_text: 'Ảnh tổn thương',
          type_question: 'image_upload',
          order: 2,
          is_required: false,
          allow_image: true,
          options: [],
        },
        {
          question_id: 'CAP_A7_DA_DIEU_TRI',
          question_text: 'Đã điều trị trước khi đến khám?',
          type_question: 'radio',
          order: 3,
          is_required: false,
          allow_image: false,
          options: [
            { id: 56, option_text: 'Có', option_value: 'co', order: 1, trigger_image_upload: false },
            { id: 57, option_text: 'Không', option_value: 'khong', order: 2, trigger_image_upload: false },
          ],
        },
        {
          question_id: 'CAP_A7_CHI_TIET',
          parent_question_id: 'CAP_A7_DA_DIEU_TRI',
          show_if_answer: { value: 'co' },
          question_text: 'Chi tiết thuốc',
          type_question: 'text',
          order: 4,
          is_required: false,
          allow_image: false,
          options: [],
        },
      ],
    },
  ],
};

function createMockBackend() {
  let nextRecordId = 200;
  let nextAnswerId = 500;
  let nextAttachmentId = 800;
  let nextAnswerImageId = 900;
  let nextExamId = 300;
  let nextRxId = 400;

  const state = {
    records: new Map(),
    answersByRecord: new Map(),
    attachments: new Map(),
    answerImages: new Map(), // answerId -> [{ id, option_value, attachment }]
    examsByRecord: new Map(),
    examsById: new Map(),
    prescriptionsByRecord: new Map(),
    stopInstructionsByRx: new Map(),
    clinicalPutCalls: [],
    detachedImageLinkIds: [],
    createCalls: [],
  };

  function upsertAnswers(recordId, incoming) {
    const existing = state.answersByRecord.get(recordId) ?? [];
    const byQ = new Map(existing.map((a) => [a.question_id, a]));
    for (const item of incoming) {
      const prev = byQ.get(item.question_id);
      const id = prev ? prev.id : ++nextAnswerId;
      byQ.set(item.question_id, {
        id,
        medical_record_id: recordId,
        question_id: item.question_id,
        question_option_id: item.question_option_id ?? null,
        answer_text: item.answer_text ?? null,
        answer_value: item.answer_value ?? null,
        answered_by: 101,
      });
    }
    const list = [...byQ.values()];
    state.answersByRecord.set(recordId, list);
    return list;
  }

  const handler = async (url, init = {}) => {
    const u = String(url);
    const method = (init.method ?? 'GET').toUpperCase();

    if (u.startsWith('blob:') || u.startsWith('data:') || u.startsWith('file:')) {
      return jsonResp(200, {});
    }

    const parsedUrl = new URL(u);
    const pathname = parsedUrl.pathname.replace(/^\/api\/v1/, '');
    const body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) : undefined;

    // 1. Triage
    if (method === 'GET' && pathname === '/triage/red-alert/config') {
      return jsonResp(200, {
        code: '1000',
        message: 'OK',
        data: {
          questionnaire_version: 'APP_GD1_V1',
          default_emergency_phone: '115',
          emergency_warning_message: 'Nguy cơ phản vệ',
          questions: [
            { field_key: 'has_breathing_difficulty', label: 'Khó thở' },
            { field_key: 'has_dizziness_or_chest_tightness', label: 'Chóng mặt, tức ngực' },
            { field_key: 'has_lip_tongue_or_throat_swelling', label: 'Sưng môi lưỡi' },
            { field_key: 'has_abdominal_pain_or_persistent_vomiting', label: 'Đau bụng, nôn liên tục' },
          ],
        },
      });
    }
    if (method === 'POST' && pathname === '/triage/red-alert') {
      const hasRisk = Boolean(
        body.has_breathing_difficulty ||
          body.has_dizziness_or_chest_tightness ||
          body.has_lip_tongue_or_throat_swelling ||
          body.has_abdominal_pain_or_persistent_vomiting,
      );
      return jsonResp(200, {
        code: '1000',
        message: 'OK',
        data: {
          screening_id: 1,
          application_session_id: 'sess-1',
          has_anaphylaxis_risk: hasRisk,
          completed_at: body.completed_at,
        },
      });
    }

    // 2. Templates
    if (method === 'GET' && pathname === '/templates/MAN_TU_KHAI') {
      return jsonResp(200, { code: '1000', message: 'OK', data: MAN_TEMPLATE });
    }
    if (method === 'GET' && pathname === '/templates/CAP_TU_KHAI') {
      return jsonResp(200, { code: '1000', message: 'OK', data: CAP_TEMPLATE });
    }

    // 3. FormRecord create (enforce single active record -> 409 / 1005 just like live BE!)
    if (method === 'POST' && pathname === '/medical_records') {
      state.createCalls.push(body);
      const pid = Number(body.patient_id ?? 101);
      const active = [...state.records.values()].find(
        (r) =>
          r.patient_id === pid &&
          (r.status === 'pending' || r.status === 'draft' || r.status === 'in_progress'),
      );
      if (active) {
        return jsonResp(409, {
          code: '1005',
          message: 'Dữ liệu đã tồn tại hoặc xung đột trạng thái.',
          data: null,
        });
      }
      const id = ++nextRecordId;
      const rec = {
        record_id: id,
        patient_id: pid,
        full_name: 'Nguyễn Văn Bệnh Nhân',
        record_type: body.loai_benh_an ?? 'MAN',
        template_id: body.template_id ?? null,
        status: 'pending',
        first_examination_at: null,
        assigned_doctor_id: null,
      };
      state.records.set(id, rec);
      upsertAnswers(id, Array.isArray(body.answers) ? body.answers : []);
      return jsonResp(200, { code: '1000', message: 'OK', data: rec });
    }

    // 4. Patient history + eligibility
    const historyMatch = pathname.match(/^\/patients\/(\d+)\/medical-records\/history$/);
    if (method === 'GET' && historyMatch) {
      const pid = Number(historyMatch[1]);
      const rows = [...state.records.values()]
        .filter((r) => r.patient_id === pid)
        .map((r) => ({ record_id: r.record_id }));
      return jsonResp(200, { code: '1000', message: 'OK', data: rows });
    }
    if (method === 'GET' && pathname === '/uas7-scores/eligibility') {
      const active = [...state.records.values()].find((r) => r.status !== 'cancelled');
      return jsonResp(200, {
        code: '1000',
        message: 'OK',
        data: { active_record_id: active?.record_id ?? null, eligible: Boolean(active) },
      });
    }

    // 5. Medical records list / detail / update
    if (method === 'GET' && pathname === '/medical-records') {
      const items = [...state.records.values()].sort((a, b) => b.record_id - a.record_id);
      return jsonResp(200, { code: '1000', message: 'OK', data: { items, total: items.length } });
    }
    const detailMatch = pathname.match(/^\/medical-records\/(\d+)$/);
    if (detailMatch) {
      const id = Number(detailMatch[1]);
      const rec = state.records.get(id);
      if (!rec) return jsonResp(404, { code: '1004', message: 'Not found', data: null });
      if (method === 'GET') {
        return jsonResp(200, { code: '1000', message: 'OK', data: rec });
      }
      if (method === 'PUT') {
        if (body.trang_thai) rec.status = body.trang_thai;
        if (body.ket_qua_dieu_tri_bao_hiem) rec.insurance_treatment_outcome = body.ket_qua_dieu_tri_bao_hiem;
        if (body.chan_doan_ban_dau_phong_kham) rec.initial_clinic_diagnosis = body.chan_doan_ban_dau_phong_kham;
        if (body.chan_doan_tuyen_truoc) rec.referral_diagnosis = body.chan_doan_tuyen_truoc;
        if (body.thoi_gian_khoi_phat_tuan != null) rec.onset_duration_weeks = body.thoi_gian_khoi_phat_tuan;
        state.clinicalPutCalls.push({ pathname, body });
        return jsonResp(200, { code: '1000', message: 'OK', data: rec });
      }
    }

    // 6. Answers GET / PUT
    const answersMatch = pathname.match(/^\/medical_records\/(\d+)\/answers$/);
    if (answersMatch) {
      const id = Number(answersMatch[1]);
      if (method === 'GET') {
        return jsonResp(200, { code: '1000', message: 'OK', data: state.answersByRecord.get(id) ?? [] });
      }
      if (method === 'PUT') {
        const saved = upsertAnswers(id, Array.isArray(body?.answers) ? body.answers : []);
        return jsonResp(200, { code: '1000', message: 'OK', data: { count: saved.length } });
      }
    }

    // 7. Attachments & Answer Images
    if (method === 'POST' && pathname === '/attachments') {
      const attId = ++nextAttachmentId;
      const att = {
        attachment_id: attId,
        record_id: Number(parsedUrl.searchParams.get('record_id') ?? 0),
        original_file_name: `photo_${attId}.jpg`,
        file_url: `http://160.191.46.107:9000/mayday/photo_${attId}.jpg`,
        file_format: 'image/jpeg',
        purpose_category: parsedUrl.searchParams.get('purpose_category'),
      };
      state.attachments.set(String(attId), att);
      return jsonResp(200, { code: '1000', message: 'OK', data: att });
    }
    if (method === 'POST' && pathname === '/answer-images') {
      const linkId = ++nextAnswerImageId;
      const att = state.attachments.get(String(body.attachment_id)) ?? {
        attachment_id: body.attachment_id,
        file_url: `http://160.191.46.107:9000/mayday/photo_${body.attachment_id}.jpg`,
        original_file_name: `photo_${body.attachment_id}.jpg`,
      };
      const list = state.answerImages.get(Number(body.answer_id)) ?? [];
      list.push({
        id: linkId,
        option_value: body.option_value ?? null,
        attachment: {
          attachment_id: att.attachment_id,
          file_url: att.file_url,
          file_name: att.original_file_name,
        },
      });
      state.answerImages.set(Number(body.answer_id), list);
      return jsonResp(200, { code: '1000', message: 'OK', data: { id: linkId } });
    }
    const ansImgMatch = pathname.match(/^\/answer-images\/(\d+)$/);
    if (ansImgMatch) {
      const id = Number(ansImgMatch[1]);
      if (method === 'GET') {
        return jsonResp(200, { code: '1000', message: 'OK', data: state.answerImages.get(id) ?? [] });
      }
      if (method === 'DELETE') {
        state.detachedImageLinkIds.push(id);
        for (const [ansId, rows] of state.answerImages.entries()) {
          state.answerImages.set(ansId, rows.filter((r) => r.id !== id));
        }
        return jsonResp(200, { code: '1000', message: 'OK', data: {} });
      }
    }

    // 8. Exams + Clinical consultation endpoints
    if (method === 'POST' && pathname === '/exams') {
      const examId = ++nextExamId;
      const rid = Number(body.record_id);
      const list = state.examsByRecord.get(rid) ?? [];
      const rec = state.records.get(rid);
      if (rec && rec.status === 'pending') rec.status = 'in_progress';
      const exam = {
        exam_id: examId,
        record_id: rid,
        record_type: rec?.record_type ?? 'MAN',
        visit_number: list.length + 1,
        exam_date: body.exam_date,
        status: 'in_progress',
        visit_summary: body.visit_summary ?? null,
        instructions: body.instructions ?? null,
        follow_up_date: null,
        clinical_findings: {},
      };
      list.push(exam);
      state.examsByRecord.set(rid, list);
      state.examsById.set(examId, exam);
      return jsonResp(200, { code: '1000', message: 'OK', data: exam });
    }
    if (method === 'GET' && pathname === '/exams') {
      const rid = Number(parsedUrl.searchParams.get('record_id') ?? 0);
      return jsonResp(200, { code: '1000', message: 'OK', data: state.examsByRecord.get(rid) ?? [] });
    }
    const examDetailMatch = pathname.match(/^\/exams\/(\d+)$/);
    if (examDetailMatch) {
      const examId = Number(examDetailMatch[1]);
      const exam = state.examsById.get(examId);
      if (!exam) return jsonResp(404, { code: '1004', message: 'Not found', data: null });
      if (method === 'GET') return jsonResp(200, { code: '1000', message: 'OK', data: exam });
      if (method === 'PUT') {
        Object.assign(exam, body);
        state.clinicalPutCalls.push({ pathname, body });
        return jsonResp(200, { code: '1000', message: 'OK', data: exam });
      }
    }

    if (
      method === 'PUT' &&
      [
        '/chronic-diagnosis',
        '/chronic-exam-findings',
        '/activity-assessments',
        '/proms',
        '/lab-results',
        '/self-history',
        '/previous-episodes',
        '/acute-diagnosis',
        '/acute-exam-findings',
        '/allergy-context',
        '/infection-status',
      ].includes(pathname)
    ) {
      state.clinicalPutCalls.push({ pathname, body });
      return jsonResp(200, { code: '1000', message: 'OK', data: body });
    }

    // 9. Prescriptions & Stop Instructions
    if (method === 'POST' && pathname === '/prescriptions') {
      const rxId = ++nextRxId;
      const rid = Number(body.record_id);
      const rx = {
        prescription_id: rxId,
        record_id: rid,
        exam_id: body.exam_id,
        prescribed_date: body.prescribed_date,
        treatment_notes: body.treatment_notes ?? null,
        items: (body.items ?? []).map((it, idx) => ({
          prescription_item_id: idx + 1,
          medicine_id: it.medicine_id ?? null,
          medicine_name: it.custom_medicine_name ?? 'Bilastine 20mg',
          dosage: it.dosage,
          duration: it.duration,
        })),
        created_at: '2026-12-29T10:00:00Z',
      };
      const list = state.prescriptionsByRecord.get(rid) ?? [];
      list.unshift(rx);
      state.prescriptionsByRecord.set(rid, list);
      return jsonResp(200, { code: '1000', message: 'OK', data: rx });
    }
    if (method === 'GET' && pathname === '/prescriptions') {
      const rid = Number(parsedUrl.searchParams.get('record_id') ?? 0);
      return jsonResp(200, { code: '1000', message: 'OK', data: state.prescriptionsByRecord.get(rid) ?? [] });
    }
    if (method === 'PUT' && pathname === '/stop-instructions') {
      state.stopInstructionsByRx.set(Number(body.prescription_id), {
        prescription_id: Number(body.prescription_id),
        instructions: body.instructions ?? [],
      });
      return jsonResp(200, {
        code: '1000',
        message: 'OK',
        data: state.stopInstructionsByRx.get(Number(body.prescription_id)),
      });
    }

    throw new Error(`Unhandled mock API request: ${method} ${pathname}`);
  };

  return { state, handler };
}

const SAMPLE_CHRONIC_DRAFT = {
  classify: {
    lesionKind: 'both',
    over6Weeks: true,
    whealDuration: '1_24h',
    branch: 'MAN',
    photos: [{ uri: 'file:///lesion.jpg', name: 'lesion.jpg', mimeType: 'image/jpeg', size: 1200 }],
  },
  risk: {
    allergen: { food: '', medication: '', insect: '', other: '' },
    hasAllergyHistory: 'no',
    hasAnaphylaxisHistory: 'no',
    allergyHistoryDetail: '',
    anaphylaxisHistoryDetail: '',
    comorbidities: [],
  },
  chronic: {
    b1PrevDiagnosis: 'Mày đay mạn tính tự phát',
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
    b3CardsNoMed: [],
    b3CardsWithMed: [],
    b3AggravatingFactors: [],
    b4Contexts: [],
    b4OtherContext: '',
    b4Locations: [],
    b4Side: null,
    b4TotalEpisodes: null,
    b4HospitalEpisodes: null,
    b4DurationNoMed: null,
    b4DurationWithMed: null,
    b4DurationOrderNote: '',
    b4RecentWeekAngioedema: null,
    b5HadPreviousEpisodes: 'no',
    b5AgeAtOnset: null,
    b5PreviousCount: null,
    b5Course: null,
    b5Hospitalized: null,
    b5HospitalizedCount: '',
    b5LastEpisodeAgo: '',
    b5Notes: '',
    b6TreatedBefore: 'yes',
    b6Drugs: [
      {
        id: 'd1',
        name: 'Bilastine',
        dosage: '20mg',
        duration: '2 tuần',
        adherence: 'regular',
        response: 'partial',
        photo: { uri: 'file:///med.jpg', name: 'med.jpg', mimeType: 'image/jpeg', size: 900 },
      },
    ],
    b7Atopic: 'no',
    b7Thyroid: 'no',
    b7Autoimmune: 'no',
    b7Allergy: 'no',
    b7AllergyDetail: '',
    b7Anaphylaxis: 'no',
    b7AnaphylaxisDetail: '',
    b7ChronicInfection: 'no',
    b7OtherDisease: 'no',
    b7OtherDiseaseDetail: '',
    b8FamilyHas: 'no',
    b8FamilyMembers: [],
    completedSteps: ['B.1', 'B.2', 'B.3', 'B.4', 'B.5', 'B.6', 'B.7', 'B.8'],
  },
};

const SAMPLE_ACUTE_DRAFT = {
  classify: {
    lesionKind: 'wheal',
    over6Weeks: false,
    photos: [{ uri: 'file:///acute.jpg', name: 'acute.jpg', mimeType: 'image/jpeg', size: 1100 }],
  },
  risk: {
    allergen: { food: '', medication: '', insect: '', other: '' },
    hasAllergyHistory: 'no',
    hasAnaphylaxisHistory: 'no',
    allergyHistoryDetail: '',
    anaphylaxisHistoryDetail: '',
    comorbidities: [],
  },
  acute: {
    onsetQuick: '2 ngày trước',
    onsetDate: '2026-12-27',
    skin: { symptoms: [], history: [], vsUsual: null },
    respiratory: { symptoms: [], history: [], vsUsual: null },
    cardiovascular: { symptoms: [], history: [], vsUsual: null },
    gastrointestinal: { symptoms: [], history: [], vsUsual: null },
    infections: {},
    infectionOtherDetail: '',
    treatmentBeforeVisit: 'yes',
    treatmentDetails: 'Loratadine 10mg',
    selfHistoryNotes: '',
    familyHistoryHas: 'no',
    familyHistoryDetail: '',
    completedSteps: ['A.1', 'A.9'],
  },
};

test('Full E2E flow: Patient registration rules -> triage -> chronic intake (+1005 recovery) -> Doctor review & consultation -> Patient follow-up view', async () => {
  const { state, handler } = createMockBackend();
  const prevFetch = globalThis.fetch;
  globalThis.fetch = handler;

  try {
    // === CHẶNG 1: Mật khẩu 8–72 ký tự & dịch lỗi too_long ===
    const pwSchema = rules.password();
    assert.equal(pwSchema.safeParse('123456').success, false);
    assert.equal(pwSchema.safeParse('1234567').success, false);
    assert.equal(pwSchema.safeParse('12345678').success, true);
    assert.equal(pwSchema.safeParse('a'.repeat(72)).success, true);
    assert.equal(pwSchema.safeParse('a'.repeat(73)).success, false);

    const mappedErr = extractFieldErrors({
      errors: [{ field: 'password', reason: 'too_long' }],
    });
    assert.equal(mappedErr?.password, 'Mật khẩu phải từ 8 đến 72 ký tự.');

    // === CHẶNG 2: Bệnh nhân đăng nhập -> Sàng lọc cấp cứu -> Khai báo mạn tính ===
    await session.signIn(
      makeJwt(),
      {
        user_id: 101,
        person_id: 101,
        full_name: 'Nguyễn Văn Bệnh Nhân',
        display_name: 'Nguyễn Văn Bệnh Nhân',
        phone: '0901234567',
        role_id: 3,
        role_name: 'benh_nhan',
      },
      { remember: false },
    );

    const triageCfg = await triageApi.getConfig();
    assert.equal(triageCfg.questions.length, 4);
    const triageRes = await triageApi.submit({
      questionnaire_version: triageCfg.questionnaire_version,
      has_breathing_difficulty: false,
      has_dizziness_or_chest_tightness: false,
      has_lip_tongue_or_throat_swelling: false,
      has_abdominal_pain_or_persistent_vomiting: false,
      started_at: '2026-12-29T09:00:00Z',
      completed_at: '2026-12-29T09:00:20Z',
    });
    assert.equal(triageRes.has_anaphylaxis_risk, false);

    // Tạo hồ sơ MAN_TU_KHAI lần đầu kèm 2 ảnh (tổn thương + vỏ thuốc)
    const firstSubmit = await submitChronicIntake(101, SAMPLE_CHRONIC_DRAFT);
    assert.equal(firstSubmit.updatedExisting, false);
    assert.deepEqual(firstSubmit.missing, []);
    const recordId = firstSubmit.recordId;
    assert.ok(recordId > 0);

    // Kiểm tra nhãn thân thiện bệnh nhân KHÔNG chứa #ID hay dấu "–"
    const createdRec = await recordsApi.detail(recordId);
    const patientTitle = getPatientRecordTitle(createdRec);
    const patientDesc = getPatientRecordDescription(createdRec);
    assert.equal(patientTitle, 'Hồ sơ mày đay mạn');
    assert.ok(!patientTitle.includes('#'));
    assert.ok(!patientDesc.includes('#'));
    assert.notEqual(patientDesc.trim(), '–');

    // Hồi quy 1005: bệnh nhân bấm Hoàn tất lần nữa khi hồ sơ pending đã tồn tại -> cập nhật hồ sơ cũ, KHÔNG gọi create rỗng!
    const createCountBefore = state.createCalls.length;
    const secondSubmit = await submitChronicIntake(101, {
      ...SAMPLE_CHRONIC_DRAFT,
      chronic: { ...SAMPLE_CHRONIC_DRAFT.chronic, b1PrevDiagnosis: 'Cập nhật chẩn đoán tuyến trước' },
    });
    assert.equal(secondSubmit.recordId, recordId);
    assert.equal(secondSubmit.updatedExisting, true);
    assert.equal(
      state.createCalls.length,
      createCountBefore + 1,
      'Must NOT invoke a second empty recordsApi.create({ answers: [] }) after 1005',
    );

    // === CHẶNG 3: Bác sĩ xem bệnh án & Mở khám (Tab A Hành chính & Tự khai) ===
    await session.signIn(
      makeJwt(),
      {
        user_id: 202,
        person_id: 202,
        full_name: 'BS. Trần Chuyên Khoa',
        display_name: 'BS. Trần Chuyên Khoa',
        phone: '0909998888',
        role_id: 2,
        role_name: 'bac_si',
      },
      { remember: false },
    );

    const doctorRecords = await recordsApi.all({ page: 1, limit: 20 });
    assert.ok(doctorRecords.items.some((r) => r.medical_record_id === recordId));

    const answers = await recordsApi.answers(recordId);
    assert.ok(answers.length >= 4);

    // Giải nén câu trả lời { value } -> KHÔNG bị null, rẽ nhánh questionVisible hoạt động đúng!
    const parsedValues = parseRecordAnswersToFormValues(answers, MAN_TEMPLATE);
    assert.equal(parsedValues.MAN_B1_TUYEN_TRUOC, 'Cập nhật chẩn đoán tuyến trước');
    assert.equal(parsedValues.MAN_B2_SO_TUAN, 14);
    assert.equal(parsedValues.MAN_B2_BIEU_HIEN, 'ca_hai');
    assert.equal(parsedValues.MAN_B3_HIEN_TAI, 'co');
    assert.deepEqual(parsedValues.MAN_B3_HOAN_CANH, ['ngau_nhien', 'lanh']);

    const allQuestions = MAN_TEMPLATE.sections.flatMap((s) => s.questions);
    const b3HienTai = allQuestions.find((q) => q.question_id === 'MAN_B3_HIEN_TAI');
    assert.equal(questionVisible(b3HienTai, parsedValues, allQuestions), true);

    // Lọc câu hỏi có ảnh (tránh bão N+1 request)
    const imageAnswers = filterImageCapableAnswers(answers, MAN_TEMPLATE);
    assert.equal(imageAnswers.length, 2, 'Only MAN_B3_ANH and MAN_B6_ANH_THUOC should query answer-images');

    // Chống crash QuestionImageField khi images = undefined (lỗi màn đỏ trong ảnh chụp!)
    const nonImageQuestion = allQuestions.find((q) => q.question_id === 'MAN_B2_BIEU_HIEN');
    assert.doesNotThrow(() => {
      const readOnlyResult = QuestionImageField({
        question: nonImageQuestion,
        answer: parsedValues.MAN_B2_BIEU_HIEN,
        images: undefined,
        onChange: () => {},
        editable: false,
      });
      assert.equal(readOnlyResult, null);
    });
    const imageQuestion = allQuestions.find((q) => q.question_id === 'MAN_B3_ANH');
    assert.doesNotThrow(() => {
      const editResult = QuestionImageField({
        question: imageQuestion,
        answer: null,
        images: undefined,
        onChange: () => {},
        editable: true,
      });
      assert.ok(editResult !== null);
    });

    // Tải ảnh đã gắn & kiểm tra saveRecordImages không xóa nhầm ảnh cũ khi không thay đổi
    const loadedImages = {};
    for (const ans of imageAnswers) {
      const rows = await mediaApi.answerImages(ans.id);
      if (rows.length) {
        loadedImages[ans.question_id] = rows.map((r) => ({
          attachment_id: r.attachment.attachment_id,
          file_url: r.attachment.file_url,
          file_name: r.attachment.file_name,
        }));
      }
    }
    assert.ok((loadedImages.MAN_B3_ANH?.length ?? 0) >= 1, 'Lesion intake photo must be linked to MAN_B3_ANH');
    assert.ok((loadedImages.MAN_B6_ANH_THUOC?.length ?? 0) >= 1, 'Med photo must be linked to MAN_B6_ANH_THUOC');

    await saveRecordImages(recordId, MAN_TEMPLATE, parsedValues, loadedImages, 'patient', loadedImages);
    assert.equal(state.detachedImageLinkIds.length, 0, 'Unchanged images must NEVER be detached');

    // === CHẶNG 4: Bác sĩ tạo lần khám -> ghi lâm sàng -> kê đơn -> hoàn tất khám & chốt bệnh án ===
    const exam = await examsApi.create({
      record_id: recordId,
      exam_date: '2026-12-29',
      has_fever: false,
    });
    assert.ok(exam.exam_id > 0);

    // Xung đột 1005 khi hồ sơ đã chuyển sang in_progress -> báo IntakeRecordConflictError rõ ràng
    await session.signIn(
      makeJwt(),
      {
        user_id: 101,
        person_id: 101,
        full_name: 'Nguyễn Văn Bệnh Nhân',
        display_name: 'Nguyễn Văn Bệnh Nhân',
        phone: '0901234567',
        role_id: 3,
        role_name: 'benh_nhan',
      },
      { remember: false },
    );
    await assert.rejects(
      () => submitAcuteIntake(101, SAMPLE_ACUTE_DRAFT),
      (err) => err instanceof IntakeRecordConflictError && err.existingRecordId === recordId,
    );

    // Chuyển lại sang Bác sĩ hoàn tất khám lâm sàng
    await session.signIn(
      makeJwt(),
      {
        user_id: 202,
        person_id: 202,
        full_name: 'BS. Trần Chuyên Khoa',
        display_name: 'BS. Trần Chuyên Khoa',
        phone: '0909998888',
        role_id: 2,
        role_name: 'bac_si',
      },
      { remember: false },
    );

    await saveSection('record', exam.exam_id, recordId, {
      chan_doan_ban_dau_phong_kham: 'Mày đay mạn tính tự phát (CSU)',
      thoi_gian_khoi_phat_tuan: '14',
    });
    await saveSection('diagnosis', exam.exam_id, recordId, {
      chan_doan_chinh: 'CSU',
      bieu_hien_qua_trinh_benh: 'Ca hai',
    });
    await saveSection('findings', exam.exam_id, recordId, {
      hien_tai_co_san_phu: 'true',
      trong_dot_co_phu_mach: 'true',
      diem_aas7: '18',
    });
    await saveSection('activity', exam.exam_id, recordId, {
      has_seven_days_data: 'true',
      hss7_wheal_without_medication: '10',
      iss7_itch_without_medication: '12',
    });
    await saveSection('proms', exam.exam_id, recordId, {
      uct_score: '10',
      dlqi_score: '8',
    });
    await saveSection('labs', exam.exam_id, recordId, {
      autologous_serum_skin_test_result: 'Am tinh',
      crp: '1,8',
    });

    const rx = await prescriptionsApi.create({
      medical_record_id: recordId,
      exam_id: exam.exam_id,
      note: 'Uống đều mỗi sáng, tái khám đúng hẹn.',
      items: [
        {
          medicine_name: 'Bilastine 20mg',
          dosage: '1 viên/ngày',
          frequency: 'Sáng',
          duration: '4 tuần',
          instruction: 'Uống trước ăn 1 giờ',
        },
      ],
    });
    assert.equal(rx.items.length, 1);

    await prescriptionsApi.upsertStopInstructions(rx.id, [
      {
        medication_to_stop: 'Bilastine 20mg',
        stop_from_date: '2027-01-20',
        duration_off_days: 5,
        purpose: 'Test kich thich',
      },
    ]);

    await saveSection('visit', exam.exam_id, recordId, {
      exam_date: '2026-12-29',
      follow_up_date: '2027-01-26',
      visit_summary: 'BN CSU có phù mạch, UAS7 22/42, UCT 10/16.',
      instructions: 'Ghi nhật ký UAS7 hằng ngày và ngưng thuốc trước tái khám 5 ngày.',
      status: 'completed',
    });
    await recordsApi.update(recordId, {
      status: 'completed',
      insurance_treatment_outcome: 'Do',
    });

    // === CHẶNG 5: Bệnh nhân xem lại bệnh án, lần khám & đơn thuốc sau khi khám xong ===
    await session.signIn(
      makeJwt(),
      {
        user_id: 101,
        person_id: 101,
        full_name: 'Nguyễn Văn Bệnh Nhân',
        display_name: 'Nguyễn Văn Bệnh Nhân',
        phone: '0901234567',
        role_id: 3,
        role_name: 'benh_nhan',
      },
      { remember: false },
    );

    const patientHistory = await recordsApi.history(101, 1, 10);
    const completedRecord = patientHistory.items.find((r) => r.medical_record_id === recordId);
    assert.ok(completedRecord);
    assert.equal(completedRecord.status, 'completed');
    assert.equal(getPatientRecordTitle(completedRecord), 'Hồ sơ mày đay mạn');
    assert.ok(getPatientRecordDescription(completedRecord).includes('Mày đay mạn tính tự phát'));

    const patientExams = await examsApi.list(recordId);
    assert.equal(patientExams.length, 1);
    assert.equal(patientExams[0].status, 'completed');
    assert.equal(patientExams[0].follow_up_date, '2027-01-26');

    const patientRxs = await prescriptionsApi.listByRecord(recordId);
    assert.equal(patientRxs.length, 1);
    assert.equal(patientRxs[0].items[0].medicine_name, 'Bilastine 20mg');

    // Sau khi hồ sơ cũ đã completed, bệnh nhân khai báo đợt cấp mới (CAP_TU_KHAI) thành công!
    const acuteSubmit = await submitAcuteIntake(101, SAMPLE_ACUTE_DRAFT);
    assert.equal(acuteSubmit.updatedExisting, false);
    assert.deepEqual(acuteSubmit.missing, []);
    const acuteAnswers = await recordsApi.answers(acuteSubmit.recordId);
    const parsedAcute = parseRecordAnswersToFormValues(acuteAnswers, CAP_TEMPLATE);
    assert.equal(parsedAcute.CAP_A7_DA_DIEU_TRI, 'co');
    assert.equal(parsedAcute.CAP_A7_CHI_TIET, 'Loratadine 10mg');
  } finally {
    globalThis.fetch = prevFetch;
  }
});
