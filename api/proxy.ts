const DEFAULT_UPSTREAM_BASE = 'http://160.191.46.107:8090/api/v1';

const STRIPPED_REQUEST_HEADERS = new Set([
  'host',
  'origin',
  'referer',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'accept-encoding',
]);

const STRIPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding',
  'content-length',
]);

function buildUpstreamUrl(requestUrl: string): string {
  const upstreamBase = (process.env.UPSTREAM_API_URL || DEFAULT_UPSTREAM_BASE).replace(/\/+$/, '');
  const incoming = new URL(requestUrl);
  const rawSegments = incoming.searchParams.getAll('__path');
  const forwardParams = new URLSearchParams(incoming.searchParams);
  forwardParams.delete('__path');

  let subPath = rawSegments.filter(Boolean).join('/');
  if (!subPath && incoming.pathname.startsWith('/api/v1')) {
    subPath = incoming.pathname.slice('/api/v1'.length);
  }
  const normalizedPath = subPath.replace(/^\/+/, '');
  const queryString = forwardParams.toString();
  const baseWithPath = normalizedPath ? `${upstreamBase}/${normalizedPath}` : upstreamBase;
  return queryString ? `${baseWithPath}?${queryString}` : baseWithPath;
}

async function handleProxy(request: Request): Promise<Response> {
  const upstreamUrl = buildUpstreamUrl(request.url);
  const headers = new Headers();

  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (STRIPPED_REQUEST_HEADERS.has(lower)) return;
    if (lower.startsWith('x-vercel-') || lower.startsWith('x-forwarded-')) return;
    headers.set(key, value);
  });

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    let body: ArrayBuffer | undefined;
    if (hasBody) {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > 0) body = buffer;
    }

    const upstream = await fetch(upstreamUrl, {
      method,
      headers,
      body,
      redirect: 'manual',
    });

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) return;
      responseHeaders.append(key, value);
    });

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('[api/proxy] Upstream request failed:', {
      method,
      upstreamUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return Response.json(
      {
        code: '9903',
        message: 'Không thể kết nối tới máy chủ hệ thống. Vui lòng thử lại sau.',
        data: null,
      },
      { status: 502 },
    );
  }
}

export async function GET(request: Request) {
  return handleProxy(request);
}

export async function POST(request: Request) {
  return handleProxy(request);
}

export async function PUT(request: Request) {
  return handleProxy(request);
}

export async function PATCH(request: Request) {
  return handleProxy(request);
}

export async function DELETE(request: Request) {
  return handleProxy(request);
}

export async function HEAD(request: Request) {
  return handleProxy(request);
}

export async function OPTIONS(request: Request) {
  return handleProxy(request);
}
