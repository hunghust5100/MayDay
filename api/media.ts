const DEFAULT_MEDIA_ORIGINS = [
  'http://160.191.46.107:9000',
  'http://160.191.46.107:8090',
];

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'etag',
  'last-modified',
  'cache-control',
  'accept-ranges',
  'content-disposition',
] as const;

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(DEFAULT_MEDIA_ORIGINS);
  const rawApi = process.env.UPSTREAM_API_URL;
  if (rawApi) {
    try {
      allowed.add(new URL(rawApi).origin);
    } catch {
      // ignore invalid env
    }
  }
  const extra = process.env.UPSTREAM_MEDIA_ORIGINS;
  if (extra) {
    for (const entry of extra.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // ignore invalid entry
      }
    }
  }
  return allowed;
}

async function handleMediaProxy(request: Request, method: 'GET' | 'HEAD'): Promise<Response> {
  const incoming = new URL(request.url);
  const targetRaw = incoming.searchParams.get('url')?.trim();
  if (!targetRaw) {
    return new Response('Missing url parameter', { status: 400 });
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(targetRaw);
  } catch {
    return new Response('Invalid media url', { status: 400 });
  }

  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    return new Response('Unsupported protocol', { status: 400 });
  }

  const allowedOrigins = getAllowedOrigins();
  if (!allowedOrigins.has(targetUrl.origin)) {
    return new Response('Media origin not allowed', { status: 403 });
  }

  try {
    const upstreamHeaders = new Headers();
    const accept = request.headers.get('accept');
    if (accept) upstreamHeaders.set('accept', accept);
    const ifNoneMatch = request.headers.get('if-none-match');
    if (ifNoneMatch) upstreamHeaders.set('if-none-match', ifNoneMatch);
    const ifModifiedSince = request.headers.get('if-modified-since');
    if (ifModifiedSince) upstreamHeaders.set('if-modified-since', ifModifiedSince);

    const upstream = await fetch(targetUrl.toString(), {
      method,
      headers: upstreamHeaders,
      redirect: 'follow',
    });

    const responseHeaders = new Headers();
    for (const header of FORWARDED_RESPONSE_HEADERS) {
      const value = upstream.headers.get(header);
      if (value) responseHeaders.set(header, value);
    }
    if (!responseHeaders.has('cache-control')) {
      responseHeaders.set('cache-control', 'public, max-age=3600');
    }

    return new Response(method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('[api/media] Upstream media fetch failed:', {
      targetUrl: targetUrl.toString(),
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response('Upstream media unavailable', { status: 502 });
  }
}

export async function GET(request: Request) {
  return handleMediaProxy(request, 'GET');
}

export async function HEAD(request: Request) {
  return handleMediaProxy(request, 'HEAD');
}
