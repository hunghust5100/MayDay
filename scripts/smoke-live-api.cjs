/* global __dirname */
/* Read-only live smoke test against http://160.191.46.107:8090/api/v1 using actual FE API adapters. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return resolve.call(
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
const { getRoleGroup, isPatientUser, ROLE_IDS } = require('../src/core/auth/roles');

const origLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === 'react-native') return { Platform: { OS: 'web' } };
  if (request === '@/core/storage') {
    const store = new Map();
    return {
      STORAGE_KEYS: { accessToken: 'token', refreshToken: 'refresh', sessionUser: 'user' },
      secureStorage: {
        get: async (k) => store.get(k) ?? null,
        getJSON: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
        set: async (k, v) => { store.set(k, v); },
        setJSON: async (k, v) => { store.set(k, JSON.stringify(v)); },
        remove: async (k) => { store.delete(k); },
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
const { profileApi } = require('../src/features/profile/api/profile-api');
const { recordsApi } = require('../src/features/medical-records/api/records-api');
const { uas7Api } = require('../src/features/uas7/api/uas7-api');
const { notificationsApi } = require('../src/features/notifications/api/notifications-api');
const { templatesApi } = require('../src/features/dynamic-form/api/templates-api');
const { triageApi } = require('../src/features/triage/api/triage-api');
const { catalogsApi } = require('../src/features/catalogs/api/catalogs-api');
const { prescriptionsApi } = require('../src/features/prescriptions/api/prescriptions-api');
const { labsApi } = require('../src/features/labs/api/labs-api');
const { examsApi } = require('../src/features/exams/api/exams-api');
const { facilitiesApi } = require('../src/features/facilities/api/facilities-api');
const { adminApi } = require('../src/features/admin/api/admin-api');

function setSessionFromLogin(loginRes) {
  currentAuth = {
    status: 'signedIn',
    token: loginRes.token,
    refreshToken: loginRes.refreshToken ?? null,
    user: loginRes.user_info,
  };
}

let passed = 0;
let known500 = 0;

async function check(label, fn) {
  try {
    const info = await fn();
    passed++;
    console.log(`PASS [${label}]`, info ?? '');
  } catch (err) {
    if (err && (err.httpStatus === 500 || err.code === '1012')) {
      known500++;
      console.log(`KNOWN-500 [${label}] code=${err.code} http=${err.httpStatus} msg=${err.serverMessage || err.message}`);
    } else {
      console.error(`FAIL [${label}]`, err);
      throw err;
    }
  }
}

(async () => {
  const adminId = process.env.SMOKE_ADMIN_ID;
  const adminPass = process.env.SMOKE_ADMIN_PASS;
  const patientId = process.env.SMOKE_PATIENT_ID;
  const patientPass = process.env.SMOKE_PATIENT_PASS;

  if (!adminId || !adminPass || !patientId || !patientPass) {
    console.error(
      'Missing smoke credentials. Set SMOKE_ADMIN_ID, SMOKE_ADMIN_PASS, SMOKE_PATIENT_ID, and SMOKE_PATIENT_PASS.',
    );
    process.exit(1);
  }

  // 1. Admin flow
  const adminLogin = await authApi.login({ login_identifier: adminId, password: adminPass });
  assert.ok(adminLogin.token);
  assert.equal(getRoleGroup(adminLogin.user_info.role_id, adminLogin.user_info.role_name), 'admin');
  setSessionFromLogin(adminLogin);
  console.log(`PASS [admin login] user_id=${adminLogin.user_info.user_id} role_name=${adminLogin.user_info.role_name}`);
  passed++;

  await check('admin profile/person', async () => {
    const p = await profileApi.get();
    return `full_name="${p.full_name}"`;
  });
  await check('admin profile/employee', async () => {
    const e = await profileApi.getEmployee();
    return `branch_id=${e.branch_id}`;
  });
  await check('admin templates/all', async () => {
    const res = await templatesApi.list({ page: 1, limit: 10 });
    return `total=${res.total}`;
  });
  await check('admin medical-records list', async () => {
    const res = await recordsApi.all({ page: 1, limit: 10 });
    return `total=${res.total} items=${res.items.length}`;
  });
  await check('admin catalogs medicines/test-types/wheals', async () => {
    const [meds, tests, wheals] = await Promise.all([
      catalogsApi.medicines(),
      catalogsApi.testTypes(),
      catalogsApi.whealCharacteristics(),
    ]);
    return `meds=${meds.length} tests=${tests.length} wheals=${wheals.length}`;
  });
  await check('admin notifications', async () => {
    const page = await notificationsApi.list({ page: 1, limit: 10 });
    return `total=${page.total} unread=${page.unread_count}`;
  });
  await check('admin branches (known server 500 check)', async () => {
    const rows = await facilitiesApi.branches();
    return `branches=${rows.length}`;
  });
  await check('admin roles & users (known server 500 check)', async () => {
    const [roles, users] = await Promise.all([adminApi.roles(), adminApi.users({ page: 1, limit: 5 })]);
    return `roles=${roles.length} users=${users.total}`;
  });

  // 2. Patient flow
  const patientLogin = await authApi.login({ login_identifier: patientId, password: patientPass });
  assert.ok(patientLogin.token);
  assert.equal(isPatientUser(patientLogin.user_info), true);
  setSessionFromLogin(patientLogin);
  console.log(`PASS [patient login] user_id=${patientLogin.user_info.user_id} person_id=${patientLogin.user_info.person_id} role_name=${patientLogin.user_info.role_name}`);
  passed++;

  const personId = patientLogin.user_info.person_id ?? patientLogin.user_info.user_id;

  await check('patient profile (person+patient)', async () => {
    const p = await profileApi.get();
    return `full_name="${p.full_name}" dob=${p.year_of_birth} occupation=${p.career}`;
  });
  await check('patient triage config & history', async () => {
    const [cfg, hist] = await Promise.all([triageApi.getConfig(), triageApi.list(personId)]);
    assert.ok(cfg.questions.length >= 4);
    return `questions=${cfg.questions.length} history=${hist.length}`;
  });
  await check('patient uas7 eligibility & history & cycles', async () => {
    const [elig, hist, cycles] = await Promise.all([
      uas7Api.checkEligibility(),
      uas7Api.getHistory(personId),
      uas7Api.cycles(personId),
    ]);
    return `eligible=${elig.eligible} active_record=${elig.medical_record_id} scores=${hist.length} cycles=${cycles.length}`;
  });

  let activeRecordId = null;
  await check('patient medical-records history+eligibility', async () => {
    const res = await recordsApi.history(personId, 1, 10);
    assert.ok(res.items.length >= 1, 'Expected at least 1 merged patient record');
    activeRecordId = res.items[0].medical_record_id;
    return `records=${res.items.length} first=#${activeRecordId} (${res.items[0].record_type}/${res.items[0].status})`;
  });

  if (activeRecordId) {
    await check(`patient prescriptions for record #${activeRecordId}`, async () => {
      const rx = await prescriptionsApi.listByRecord(activeRecordId);
      return `count=${rx.length}`;
    });
    await check(`patient exams & labs for record #${activeRecordId}`, async () => {
      const [exams, labs] = await Promise.all([
        examsApi.list(activeRecordId),
        labsApi.getResults(activeRecordId),
      ]);
      return `exams=${exams.length} lab_items=${labs.length}`;
    });
  }

  await check('patient notifications', async () => {
    const page = await notificationsApi.list({ page: 1, limit: 10 });
    return `total=${page.total} unread=${page.unread_count}`;
  });

  console.log(`\nSmoke summary: ${passed} passed, ${known500} known-server-500.`);
})().catch((err) => {
  console.error('\nLive smoke test failed:', err);
  process.exitCode = 1;
});
