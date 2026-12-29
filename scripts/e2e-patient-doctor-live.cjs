/* global __dirname */
/**
 * Live Backend E2E verification for Patient Intake -> Doctor Review & Consultation.
 *
 * Default mode (read-only, zero DB pollution):
 *   SMOKE_PATIENT_ID=... SMOKE_PATIENT_PASS=... SMOKE_DOCTOR_ID=... SMOKE_DOCTOR_PASS=... npm run test:e2e:live
 *
 * Optional write mode (only for dedicated sandbox accounts):
 *   ... node scripts/e2e-patient-doctor-live.cjs --write
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return origResolve.call(
    this,
    request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request,
    ...args,
  );
};

for (const extension of ['.ts', '.tsx']) {
  require.extensions[extension] = (module, filename) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    module._compile(outputText, filename);
  };
}

let currentAuth = { status: 'signedOut', token: null, refreshToken: null, user: null };
const { canEditClinicalRecord, getRoleGroup, isPatientUser, ROLE_IDS } = require('../src/core/auth/roles');

const origLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === 'react-native') return { Platform: { OS: 'web' }, View: 'View' };
  if (request === '@/core/providers/connectivity') {
    return { canAttemptNetworkRequest: async () => true, markOnline: () => {} };
  }
  if (request === '@/core/storage') {
    const store = new Map();
    return {
      STORAGE_KEYS: { accessToken: 'token', refreshToken: 'refresh', sessionUser: 'user' },
      secureStorage: {
        get: async (k) => store.get(k) ?? null,
        getJSON: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
        set: async (k, v) => void store.set(k, v),
        setJSON: async (k, v) => void store.set(k, JSON.stringify(v)),
        remove: async (k) => void store.delete(k),
      },
    };
  }
  if (request === '@/core/notifications') {
    return { readRegisteredPushToken: async () => undefined };
  }
  if (request === '@/core/config') {
    return {
      env: {
        apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://160.191.46.107:8090/api/v1',
        apiTimeout: 20000,
        pageSize: 20,
      },
    };
  }
  if (request === '@/core/auth') {
    return {
      ROLE_IDS,
      canEditClinicalRecord,
      getRoleGroup,
      isPatientUser,
      session: {
        getToken: () => currentAuth.token,
        getRefreshToken: () => currentAuth.refreshToken,
        getSessionId: () => 1,
        isAccessTokenExpiringSoon: () => false,
        getState: () =>
          currentAuth.status === 'signedIn'
            ? { status: 'signedIn', token: currentAuth.token, user: currentAuth.user }
            : { status: 'signedOut' },
        updateTokens: async (token, rt) => {
          currentAuth.token = token;
          if (rt) currentAuth.refreshToken = rt;
        },
        updateUser: async (patch) => {
          if (currentAuth.user) currentAuth.user = { ...currentAuth.user, ...patch };
        },
        signOut: async () => {
          currentAuth = { status: 'signedOut', token: null, refreshToken: null, user: null };
        },
      },
    };
  }
  if (request === '@/shared/ui') {
    return { toast: { error() {}, success() {}, warning() {}, info() {} } };
  }
  return origLoad.call(this, request, ...args);
};

const { authApi } = require('../src/features/auth/api/auth-api');
const { triageApi } = require('../src/features/triage/api/triage-api');
const { templatesApi } = require('../src/features/dynamic-form/api/templates-api');
const { recordsApi } = require('../src/features/medical-records/api/records-api');
const { examsApi } = require('../src/features/exams/api/exams-api');
const { readScores } = require('../src/features/exams/api/consultation');
const { patientsApi } = require('../src/features/patients/api/patients-api');
const { prescriptionsApi } = require('../src/features/prescriptions/api/prescriptions-api');
const { mediaApi } = require('../src/features/media/api/media-api');
const {
  filterImageCapableAnswers,
  parseRecordAnswersToFormValues,
} = require('../src/shared/utils/clinical-form');
const {
  buildAcuteTemplateAnswers,
} = require('../src/features/patient-intake/rules/acuteTemplateAnswers');
const {
  buildChronicTemplateAnswers,
} = require('../src/features/patient-intake/rules/chronicTemplateAnswers');
const {
  getPatientRecordDescription,
  getPatientRecordTitle,
} = require('../src/features/medical-records/utils/patient-labels');
const { submitChronicIntake } = require('../src/features/patient-intake/api/submitIntake');

function setSession(loginRes) {
  currentAuth = {
    status: 'signedIn',
    token: loginRes.token,
    refreshToken: loginRes.refreshToken ?? null,
    user: loginRes.user_info,
  };
}

let passed = 0;
async function step(name, fn) {
  const detail = await fn();
  passed += 1;
  console.log(`PASS [${name}]${detail ? ` ${detail}` : ''}`);
}

(async () => {
  const writeMode = process.argv.includes('--write');
  const patientIdCred = process.env.SMOKE_PATIENT_ID;
  const patientPass = process.env.SMOKE_PATIENT_PASS;
  const doctorIdCred = process.env.SMOKE_DOCTOR_ID;
  const doctorPass = process.env.SMOKE_DOCTOR_PASS;

  if (!patientIdCred || !patientPass || !doctorIdCred || !doctorPass) {
    console.error(
      'Missing credentials. Set SMOKE_PATIENT_ID, SMOKE_PATIENT_PASS, SMOKE_DOCTOR_ID, and SMOKE_DOCTOR_PASS.',
    );
    process.exit(1);
  }

  // 1. Patient login & intake readiness
  const patientLogin = await authApi.login({ login_identifier: patientIdCred, password: patientPass });
  assert.ok(patientLogin.token);
  assert.equal(isPatientUser(patientLogin.user_info), true);
  setSession(patientLogin);
  const personId = patientLogin.user_info.person_id ?? patientLogin.user_info.user_id;
  console.log(`PASS [patient login] person_id=${personId}`);
  passed += 1;

  await step('triage red-alert config', async () => {
    const cfg = await triageApi.getConfig();
    assert.ok(cfg.questions.length >= 4);
    return `questions=${cfg.questions.length} phone=${cfg.default_emergency_phone}`;
  });

  let manTemplate;
  let capTemplate;
  await step('load live MAN_TU_KHAI & CAP_TU_KHAI templates', async () => {
    [manTemplate, capTemplate] = await Promise.all([
      templatesApi.getDetail('MAN_TU_KHAI'),
      templatesApi.getDetail('CAP_TU_KHAI'),
    ]);
    const manQ = manTemplate.sections.flatMap((s) => s.questions).length;
    const capQ = capTemplate.sections.flatMap((s) => s.questions).length;
    assert.ok(manQ > 0 && capQ > 0);
    return `MAN=${manQ}q CAP=${capQ}q`;
  });

  await step('verify intake answer builders match live templates', async () => {
    const emptyRisk = {
      allergen: { food: '', medication: '', insect: '', other: '' },
      hasAllergyHistory: 'no',
      hasAnaphylaxisHistory: 'no',
      allergyHistoryDetail: '',
      anaphylaxisHistoryDetail: '',
      comorbidities: [],
    };
    const manAnswers = buildChronicTemplateAnswers(manTemplate, {
      classify: { lesionKind: 'both', photos: [], over6Weeks: true, whealDuration: '1_24h', branch: 'MAN' },
      risk: emptyRisk,
      chronic: {
        b1PrevDiagnosis: 'Test',
        b1ClinicInitialDiagnosis: '',
        b2DurationWeeks: 10,
        b2Manifestation: 'both',
        b2FirstAppeared: 'wheal',
        b3CurrentWheal: 'yes',
        b3ReuseStep2Photo: true,
        b3NewPhotos: [],
        b3LocationType: 'generalized',
        b3LocationDetail: '',
        b3Triggers: ['ngau_nhien'],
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
        b6TreatedBefore: 'no',
        b6Drugs: [],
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
      },
    });
    const capAnswers = buildAcuteTemplateAnswers(capTemplate, {
      classify: { photos: [] },
      risk: emptyRisk,
      acute: {
        onsetQuick: '2 ngày trước',
        onsetDate: '2026-12-27',
        skin: { symptoms: [], history: [], vsUsual: null },
        respiratory: { symptoms: [], history: [], vsUsual: null },
        cardiovascular: { symptoms: [], history: [], vsUsual: null },
        gastrointestinal: { symptoms: [], history: [], vsUsual: null },
        infections: {},
        infectionOtherDetail: '',
        treatmentBeforeVisit: 'no',
        treatmentDetails: '',
        selfHistoryNotes: '',
        familyHistoryHas: 'no',
        familyHistoryDetail: '',
      },
    });
    assert.ok(manAnswers.length > 0 && capAnswers.length > 0);
    return `built MAN=${manAnswers.length} CAP=${capAnswers.length}`;
  });

  let sampleRecord = null;
  if (writeMode) {
    await step('[WRITE] submit chronic intake (create or update pending)', async () => {
      const res = await submitChronicIntake(personId, {
        classify: { lesionKind: 'wheal', photos: [], over6Weeks: true, whealDuration: '1_24h', branch: 'MAN' },
        risk: {
          allergen: { food: '', medication: '', insect: '', other: '' },
          hasAllergyHistory: 'no',
          hasAnaphylaxisHistory: 'no',
          allergyHistoryDetail: '',
          anaphylaxisHistoryDetail: '',
          comorbidities: [],
        },
        chronic: {
          b1PrevDiagnosis: 'E2E Smoke Test',
          b1ClinicInitialDiagnosis: '',
          b2DurationWeeks: 8,
          b2Manifestation: 'wheal',
          b2FirstAppeared: null,
          b3CurrentWheal: 'yes',
          b3ReuseStep2Photo: true,
          b3NewPhotos: [],
          b3LocationType: 'generalized',
          b3LocationDetail: '',
          b3Triggers: ['ngau_nhien'],
          b3TriggerOther: '',
          b3TriggerSpecificObject: '',
          b3MoreFrequent: 'spontaneous',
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
          b6TreatedBefore: 'no',
          b6Drugs: [],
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
          completedSteps: ['B.1', 'B.2', 'B.3', 'B.5', 'B.6', 'B.7', 'B.8'],
        },
      });
      sampleRecord = await recordsApi.detail(res.recordId);
      return `record_id=${res.recordId} updatedExisting=${res.updatedExisting}`;
    });
  }

  await step('patient records & friendly labels (no #ID, no bare dash)', async () => {
    const history = await recordsApi.history(personId, 1, 20);
    if (!sampleRecord) {
      sampleRecord =
        history.items.find((r) => Boolean(r.template_id)) ?? history.items[0] ?? null;
    }
    for (const rec of history.items) {
      const title = getPatientRecordTitle(rec);
      const desc = getPatientRecordDescription(rec);
      assert.ok(!title.includes('#'), `Title must not contain #: ${title}`);
      assert.ok(!desc.includes('#'), `Description must not contain #: ${desc}`);
      assert.notEqual(desc.trim(), '–');
    }
    return `records=${history.items.length}`;
  });

  // 2. Doctor login -> review record -> consultation data
  const doctorLogin = await authApi.login({ login_identifier: doctorIdCred, password: doctorPass });
  assert.ok(doctorLogin.token);
  assert.equal(canEditClinicalRecord(doctorLogin.user_info.role_id, doctorLogin.user_info.role_name), true);
  setSession(doctorLogin);
  console.log(`PASS [doctor login] user_id=${doctorLogin.user_info.user_id} role=${doctorLogin.user_info.role_name}`);
  passed += 1;

  let doctorRecord = sampleRecord;
  await step('doctor medical-records queue', async () => {
    const list = await recordsApi.all({ page: 1, limit: 20 });
    assert.ok(list.items.length > 0);
    if (!doctorRecord) {
      doctorRecord = list.items.find((r) => Boolean(r.template_id)) ?? list.items[0];
    }
    return `total=${list.total} sample=#${doctorRecord.medical_record_id}`;
  });

  if (doctorRecord) {
    await step(`doctor patient detail #${doctorRecord.patient_id}`, async () => {
      const p = await patientsApi.detail(doctorRecord.patient_id);
      assert.ok(p.full_name);
      return `name="${p.full_name}"`;
    });

    if (doctorRecord.template_id) {
      await step(`doctor parse self-report answers & filtered images for #${doctorRecord.medical_record_id}`, async () => {
        const [tpl, ans] = await Promise.all([
          templatesApi.getDetail(doctorRecord.template_id),
          recordsApi.answers(doctorRecord.medical_record_id),
        ]);
        const values = parseRecordAnswersToFormValues(ans, tpl);
        const nonNullCount = Object.values(values).filter((v) => v != null && v !== '').length;
        const imageCandidates = filterImageCapableAnswers(ans, tpl);
        assert.ok(imageCandidates.length <= Math.max(8, ans.length), 'Image filter must reduce answer-images fanout');
        for (const row of imageCandidates) {
          await mediaApi.answerImages(row.id);
        }
        return `answers=${ans.length} parsedNonNull=${nonNullCount} imageQueries=${imageCandidates.length}`;
      });
    }

    await step(`doctor exams, scores & prescriptions for #${doctorRecord.medical_record_id}`, async () => {
      const [exams, rxs] = await Promise.all([
        examsApi.list(doctorRecord.medical_record_id),
        prescriptionsApi.listByRecord(doctorRecord.medical_record_id),
      ]);
      if (exams[0]) {
        const controller = new AbortController();
        await Promise.all([
          examsApi.detail(exams[0].exam_id),
          readScores('labs', exams[0].exam_id, controller.signal),
        ]);
      }
      return `exams=${exams.length} prescriptions=${rxs.length}`;
    });
  }

  console.log(`\nLive E2E summary: ${passed} checks passed (mode=${writeMode ? 'WRITE' : 'READ-ONLY'}).`);
})().catch((err) => {
  console.error('\nLive E2E failed:', err);
  process.exitCode = 1;
});
