import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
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

let platformOS = 'android';
let toastErrors = [];
const memoryStore = new Map();

const origLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === 'react-native') {
    return {
      Platform: {
        get OS() {
          return platformOS;
        },
        select: (obj) => obj?.[platformOS] ?? obj?.default,
      },
    };
  }
  if (request === '@/core/auth') {
    return cjsRequire('../src/core/auth/session.ts');
  }
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async (k) => memoryStore.get(k) ?? null,
      setItemAsync: async (k, v) => {
        memoryStore.set(k, v);
      },
      deleteItemAsync: async (k) => {
        memoryStore.delete(k);
      },
    };
  }
  if (request === 'expo-file-system') {
    return {
      File: class MockExpoFile {
        constructor(uri) {
          this.uri = uri;
        }
        async bytes() {
          if (this.uri === 'file:///missing.jpg') throw new Error('ENOENT');
          return new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
        }
      },
    };
  }
  if (request === '@/core/providers/connectivity') {
    return {
      canAttemptNetworkRequest: async () => true,
      markOnline: () => {},
    };
  }
  if (request === '@/shared/ui') {
    return {
      toast: {
        error: (msg) => toastErrors.push(msg),
        success: () => {},
        warning: () => {},
        info: () => {},
      },
    };
  }
  return origLoad.call(this, request, ...args);
};

function makeJwt(expOffsetSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  const payload = Buffer.from(JSON.stringify({ sub: '1', exp })).toString('base64url');
  return `${header}.${payload}.sig`;
}

function jsonResp(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function loadExpoConvertFormData() {
  const filePath = path.join(root, 'node_modules/expo/build/winter/fetch/convertFormData.js');
  const { outputText } = ts.transpileModule(fs.readFileSync(filePath, 'utf8'), {
    fileName: filePath,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', outputText);
  fn(
    (id) => (id.includes('blobUtils') ? { blobToArrayBufferAsync: async (b) => b.arrayBuffer() } : cjsRequire(id)),
    mod,
    mod.exports,
  );
  return mod.exports.convertFormDataAsync;
}

const { session } = cjsRequire('../src/core/auth/session.ts');
const { api, createFormData } = cjsRequire('../src/core/api/client.ts');
const convertFormDataAsync = loadExpoConvertFormData();

const mockUser = {
  user_id: 1,
  person_id: 1,
  full_name: 'Admin Test',
  display_name: 'Admin',
  phone: '0900000001',
  role_id: 1,
  role_name: 'admin',
};

// 1. Session JWT exp decoding & sessionId stability across updateTokens
{
  const t1 = makeJwt(3600);
  await session.signIn(t1, mockUser, { remember: true, refreshToken: 'rt-1' });
  const sid1 = session.getSessionId();
  assert.equal(session.isAccessTokenExpiringSoon(60_000), false);

  const t2 = makeJwt(10); // expiring in 10s
  await session.updateTokens(t2, 'rt-2');
  assert.equal(session.getSessionId(), sid1, 'updateTokens must preserve sessionId');
  assert.equal(session.getToken(), t2);
  assert.equal(session.getRefreshToken(), 'rt-2');
  assert.equal(session.isAccessTokenExpiringSoon(60_000), true);

  await session.signOut();
  assert.notEqual(session.getSessionId(), sid1, 'signOut must increment sessionId');
}

// 2. Wrong old password (HTTP 401 + code 1007) MUST NOT refresh or sign out
{
  toastErrors = [];
  const t1 = makeJwt(3600);
  await session.signIn(t1, mockUser, { remember: true, refreshToken: 'rt-1' });
  let refreshCalled = 0;

  globalThis.fetch = async (url) => {
    if (String(url).includes('/auth/refresh-token')) {
      refreshCalled += 1;
      return jsonResp(200, { code: '1000', message: 'OK', data: { access_token: makeJwt(3600), refresh_token: 'rt-2' } });
    }
    return jsonResp(401, { code: '1007', message: 'Invalid username/phone number or password', data: null });
  };

  await assert.rejects(
    () => api.put('/auth/change-password', { current_password: 'wrong', new_password: 'new123', confirm_password: 'new123' }),
    (err) => err.code === '1007' && err.httpStatus === 401,
  );
  assert.equal(refreshCalled, 0, 'wrong password must NOT call refresh-token');
  assert.equal(session.getState().status, 'signedIn', 'wrong password must NOT sign out');
  assert.equal(toastErrors.length, 0, 'wrong password must NOT trigger session-expired toast');
}

// 3. Concurrent 401 race: Request B finishing AFTER Request A refreshed T1->T2 must retry with T2 (not drop!)
{
  const t1 = makeJwt(3600);
  const t2 = makeJwt(7200);
  await session.signIn(t1, mockUser, { remember: true, refreshToken: 'rt-1' });

  let resolveB;
  const waitB = new Promise((r) => {
    resolveB = r;
  });
  let refreshCount = 0;
  const authHeadersSeen = [];

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/auth/refresh-token')) {
      refreshCount += 1;
      return jsonResp(200, { code: '1000', message: 'OK', data: { access_token: t2, refresh_token: 'rt-2' } });
    }
    const authHeader = init?.headers?.Authorization;
    authHeadersSeen.push(`${u.split('/').pop()}:${authHeader === `Bearer ${t2}` ? 'T2' : 'T1'}`);
    if (u.endsWith('/req-b') && authHeader === `Bearer ${t1}`) {
      await waitB;
      return jsonResp(401, { code: '1002', message: 'Expired', data: null });
    }
    if (authHeader === `Bearer ${t1}`) {
      return jsonResp(401, { code: '1002', message: 'Expired', data: null });
    }
    return jsonResp(200, { code: '1000', message: 'OK', data: { ok: u.split('/').pop() } });
  };

  const pA = api.get('/req-a');
  const pB = api.get('/req-b');
  const resA = await pA;
  assert.deepEqual(resA, { ok: 'req-a' });
  assert.equal(session.getToken(), t2);
  // Now let B's stale 401 arrive AFTER session already moved to T2
  resolveB();
  const resB = await pB;
  assert.deepEqual(resB, { ok: 'req-b' });
  assert.equal(refreshCount, 1, 'should only refresh once');
  assert.ok(authHeadersSeen.includes('req-b:T2'), 'req-b must retry with refreshed token T2');
}

// 4. Upstream 502 (e.g. Vercel proxy outage) or network error during refresh MUST NOT sign out
{
  toastErrors = [];
  const t1 = makeJwt(3600);
  await session.signIn(t1, mockUser, { remember: true, refreshToken: 'rt-1' });

  globalThis.fetch = async (url) => {
    if (String(url).includes('/auth/refresh-token')) {
      return jsonResp(502, { code: '9903', message: 'Bad Gateway', data: null });
    }
    return jsonResp(401, { code: '1002', message: 'Expired', data: null });
  };

  await assert.rejects(() => api.get('/admin/users'), (err) => err.code === '1011' && err.httpStatus === 502);
  assert.equal(session.getState().status, 'signedIn', '502 on refresh must NOT sign out');
}

// 5. Non-JSON 401 STILL refreshes & retries
{
  const t1 = makeJwt(3600);
  const t2 = makeJwt(7200);
  await session.signIn(t1, mockUser, { remember: true, refreshToken: 'rt-1' });

  globalThis.fetch = async (url, init) => {
    if (String(url).includes('/auth/refresh-token')) {
      return jsonResp(200, { code: '1000', message: 'OK', data: { access_token: t2, refresh_token: 'rt-2' } });
    }
    if (init?.headers?.Authorization === `Bearer ${t1}`) {
      return {
        ok: false,
        status: 401,
        json: async () => {
          throw new SyntaxError('Unexpected end of JSON input');
        },
      };
    }
    return jsonResp(200, { code: '1000', message: 'OK', data: { recovered: true } });
  };

  const res = await api.get('/roles');
  assert.deepEqual(res, { recovered: true });
  assert.equal(session.getToken(), t2);
}

// 6. Native createFormData is 100% compatible with Expo SDK 58 expo/fetch convertFormDataAsync
{
  platformOS = 'android';
  const OrigFormData = globalThis.FormData;
  class ExpoCompatFormData {
    constructor() {
      this._parts = [];
    }
    append(name, value) {
      this._parts.push([String(name), value]);
    }
    entries() {
      return this._parts[Symbol.iterator]();
    }
  }
  globalThis.FormData = ExpoCompatFormData;
  try {
    const nativeForm = await createFormData(
      { note: 'avatar' },
      { file: { uri: 'file:///cache/avatar.jpg', name: 'avatar.jpg', mimeType: 'image/jpeg' } },
    );
    const { body, boundary } = await convertFormDataAsync(nativeForm);
    assert.ok(body instanceof Uint8Array && body.byteLength > 0);
    const text = new TextDecoder().decode(body);
    assert.ok(text.includes(`--${boundary}`));
    assert.ok(text.includes('name="file"; filename="avatar.jpg"'));
    assert.ok(text.includes('content-type: image/jpeg'));
    assert.ok(text.includes('name="note"'));
    assert.ok(text.includes('avatar'));

    // Missing file throws clear 6007 error instead of silent NETWORK error
    await assert.rejects(
      () => createFormData({}, { file: { uri: 'file:///missing.jpg', name: 'x.jpg', mimeType: 'image/jpeg' } }),
      (err) => err.code === '6007',
    );
  } finally {
    globalThis.FormData = OrigFormData;
  }
}

// 7. Session switch mid-refresh: Session 1's slow refresh MUST NOT poison Session 2's refresh
{
  const s1Old = makeJwt(3600);
  const s1New = makeJwt(7200);
  const s2Old = makeJwt(3600);
  const s2New = makeJwt(7200);
  await session.signIn(s1Old, mockUser, { remember: true, refreshToken: 'rt-s1' });

  let resolveS1Refresh;
  const waitS1Refresh = new Promise((r) => {
    resolveS1Refresh = r;
  });

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/auth/refresh-token')) {
      const body = JSON.parse(init?.body ?? '{}');
      if (body.refresh_token === 'rt-s1') {
        await waitS1Refresh;
        return jsonResp(200, { code: '1000', message: 'OK', data: { access_token: s1New, refresh_token: 'rt-s1-2' } });
      }
      return jsonResp(200, { code: '1000', message: 'OK', data: { access_token: s2New, refresh_token: 'rt-s2-2' } });
    }
    const authHeader = init?.headers?.Authorization;
    if (authHeader === `Bearer ${s1Old}` || authHeader === `Bearer ${s2Old}`) {
      return jsonResp(401, { code: '1002', message: 'Expired', data: null });
    }
    if (authHeader === `Bearer ${s2New}`) {
      return jsonResp(200, { code: '1000', message: 'OK', data: { session: 2 } });
    }
    return jsonResp(401, { code: '1002', message: 'Unexpected token', data: null });
  };

  // Start Session 1 request that triggers slow refresh
  const pS1 = api.get('/s1-req');
  await new Promise((r) => setTimeout(r, 15));

  // Switch to Session 2 while Session 1's refresh is still in flight
  await session.signOut();
  await session.signIn(s2Old, { ...mockUser, user_id: 2 }, { remember: true, refreshToken: 'rt-s2' });

  // Session 2's request MUST refresh independently and succeed
  const resS2 = await api.get('/s2-req');
  assert.deepEqual(resS2, { session: 2 });
  assert.equal(session.getToken(), s2New);

  // Release Session 1's stale refresh — MUST NOT overwrite Session 2's token
  resolveS1Refresh();
  await assert.rejects(() => pS1);
  assert.equal(session.getToken(), s2New, 'stale Session 1 refresh must not overwrite Session 2 token');
}

// 8. Web HTTPS media proxy URL resolution & MinIO presigned URL safety
{
  const { resolveMediaUrl } = cjsRequire('../src/core/api/media-url.ts');
  const origWindow = globalThis.window;

  // Native Android keeps direct HTTP MinIO URL untouched
  platformOS = 'android';
  const minioUrl = 'http://160.191.46.107:9000/mayday/avatars/u1.jpg';
  assert.equal(resolveMediaUrl(minioUrl), minioUrl);

  // Web HTTPS routes plain-HTTP MinIO URL through /api/media?url=...
  platformOS = 'web';
  globalThis.window = { location: { protocol: 'https:' } };
  try {
    const proxied = resolveMediaUrl(minioUrl, { cacheBust: 12345 });
    assert.equal(proxied, `/api/media?url=${encodeURIComponent(minioUrl)}&_v=12345`);
    // Idempotent when already proxied
    assert.equal(resolveMediaUrl(proxied), proxied);

    // Presigned S3 URL must NOT have its signed inner query mutated
    const signedUrl = 'http://160.191.46.107:9000/mayday/a.jpg?X-Amz-Signature=abc123';
    const proxiedSigned = resolveMediaUrl(signedUrl, { cacheBust: 999 });
    assert.equal(proxiedSigned, `/api/media?url=${encodeURIComponent(signedUrl)}&_v=999`);

    // Blob / data URLs stay untouched
    assert.equal(resolveMediaUrl('blob:https://app.example/123'), 'blob:https://app.example/123');
    assert.equal(resolveMediaUrl('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');

    // Relative /uploads path resolves to backend origin and proxies on HTTPS
    const rel = resolveMediaUrl('/uploads/avatars/u1.jpg');
    assert.ok(rel.startsWith('/api/media?url='), 'relative upload path should proxy on HTTPS web');
  } finally {
    globalThis.window = origWindow;
    platformOS = 'android';
  }
}

// 9. api/media.ts allowlist rejects SSRF hosts and forwards allowed MinIO origin
{
  const mediaProxy = cjsRequire('../api/media.ts');
  const ssrfResp = await mediaProxy.GET(
    new Request('https://drmayday.vercel.app/api/media?url=http://169.254.169.254/latest/meta-data/'),
  );
  assert.equal(ssrfResp.status, 403, 'disallowed host must return 403');

  const missingResp = await mediaProxy.GET(new Request('https://drmayday.vercel.app/api/media'));
  assert.equal(missingResp.status, 400, 'missing url must return 400');

  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'http://160.191.46.107:9000/mayday/avatars/u1.jpg');
    return new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
    });
  };
  const okResp = await mediaProxy.GET(
    new Request(
      `https://drmayday.vercel.app/api/media?url=${encodeURIComponent('http://160.191.46.107:9000/mayday/avatars/u1.jpg')}&_v=123`,
    ),
  );
  assert.equal(okResp.status, 200);
  assert.equal(okResp.headers.get('content-type'), 'image/jpeg');
}

// 10. Password schema (8–72 chars) & friendly BE `too_long` password error translation
{
  const { rules } = cjsRequire('../src/shared/form/schemas.ts');
  const { extractFieldErrors } = cjsRequire('../src/core/api/client.ts');
  const pw = rules.password();
  assert.equal(pw.safeParse('123456').success, false, '6-char password must fail');
  assert.equal(pw.safeParse('1234567').success, false, '7-char password must fail');
  assert.equal(pw.safeParse('12345678').success, true, '8-char password must pass');
  assert.equal(pw.safeParse('x'.repeat(72)).success, true, '72-char password must pass');
  assert.equal(pw.safeParse('x'.repeat(73)).success, false, '73-char password must fail');

  const fieldErrors = extractFieldErrors({
    errors: [
      { field: 'password', reason: 'too_long' },
      { field: 'new_password', reason: 'too_short' },
      { field: 'full_name', reason: 'too_long' },
    ],
  });
  assert.equal(fieldErrors?.password, 'Mật khẩu phải từ 8 đến 72 ký tự.');
  assert.equal(fieldErrors?.new_password, 'Mật khẩu phải từ 8 đến 72 ký tự.');
  assert.equal(fieldErrors?.full_name, 'Giá trị quá dài.');
}

console.log('ALL 10 auth/token/upload/media-proxy/password resilience checks PASSED!');
