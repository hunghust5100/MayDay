const http = require('http');
const https = require('https');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const DEFAULT_API_ORIGIN = 'http://160.191.46.107:8090';

function getApiOrigin() {
  const raw = process.env.EXPO_PUBLIC_API_URL || `${DEFAULT_API_ORIGIN}/api/v1`;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_API_ORIGIN;
  }
}

/** Proxy `/api/v1/*` sang backend khi chạy `npm run web` local để tránh lỗi CORS trình duyệt. */
function createApiProxyMiddleware(nextMiddleware) {
  const targetOrigin = new URL(getApiOrigin());
  const transport = targetOrigin.protocol === 'https:' ? https : http;

  return (req, res, next) => {
    if (!req.url || !req.url.startsWith('/api/v1')) {
      return nextMiddleware(req, res, next);
    }

    const headers = { ...req.headers, host: targetOrigin.host };
    delete headers.origin;
    delete headers.referer;

    const proxyReq = transport.request(
      {
        protocol: targetOrigin.protocol,
        hostname: targetOrigin.hostname,
        port: targetOrigin.port || (targetOrigin.protocol === 'https:' ? 443 : 80),
        method: req.method,
        path: req.url,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
      },
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(JSON.stringify({ code: '9901', message: `Dev proxy error: ${err.message}`, data: null }));
    });

    req.pipe(proxyReq);
  };
}

const config = getDefaultConfig(__dirname);
const finalConfig = withNativeWind(config, { input: './src/global.css' });
const prevEnhanceMiddleware = finalConfig.server?.enhanceMiddleware;

finalConfig.server = {
  ...finalConfig.server,
  enhanceMiddleware: (middleware, metroServer) => {
    const base = prevEnhanceMiddleware ? prevEnhanceMiddleware(middleware, metroServer) : middleware;
    return createApiProxyMiddleware(base);
  },
};

module.exports = finalConfig;
