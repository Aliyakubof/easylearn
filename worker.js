/**
 * EasyLearn — Cloudflare Worker (Static Assets + Secure Gemini API Proxy)
 *
 * Secret setup in Cloudflare Dashboard:
 *   Workers & Pages -> easylearn -> Settings -> Variables and Secrets -> Add -> Secret
 *   Name: GEMINI_API_KEY
 *   Value: <your new Gemini API key>
 */

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
const MAX_BODY_BYTES = 12 * 1024 * 1024; // 12 MB (up to 4 compressed images)
const ALLOWED_MODELS = new Set([
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen'
]);

function isOriginAllowed(origin, requestUrl, env) {
    if (!origin) return true; // Same-origin requests without Origin header
    let parsed;
    try {
        parsed = new URL(origin);
    } catch (_) {
        return false;
    }
    if (parsed.host === requestUrl.host) return true;
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    if (parsed.hostname.endsWith('.yokubov.workers.dev')) return true;
    if (env && env.ALLOWED_ORIGIN) {
        const extras = String(env.ALLOWED_ORIGIN).split(',').map(s => s.trim()).filter(Boolean);
        if (extras.includes(origin) || extras.includes(parsed.host)) return true;
    }
    return false;
}

function buildCorsHeaders(origin, allowed) {
    const headers = {
        'Vary': 'Origin',
        'Cache-Control': 'no-store'
    };
    if (origin && allowed) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
        headers['Access-Control-Allow-Headers'] = 'Content-Type';
        headers['Access-Control-Max-Age'] = '86400';
    }
    return headers;
}

function jsonResponse(body, status, extraHeaders) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            ...extraHeaders
        }
    });
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        if (url.pathname === '/api/health') {
            const origin = request.headers.get('Origin') || '';
            const allowed = isOriginAllowed(origin, url, env);
            return jsonResponse(
                {
                    ok: true,
                    service: 'easylearn-gemini-proxy',
                    configured: Boolean(env && typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim())
                },
                200,
                buildCorsHeaders(origin, allowed)
            );
        }

        if (url.pathname === '/api/gemini') {
            const origin = request.headers.get('Origin') || '';
            const allowed = isOriginAllowed(origin, url, env);
            const cors = buildCorsHeaders(origin, allowed);

            if (request.method === 'OPTIONS') {
                return new Response(null, { status: allowed ? 204 : 403, headers: cors });
            }

            if (request.method !== 'POST') {
                return jsonResponse(
                    { error: { code: 405, message: 'Method Not Allowed. Use POST.' } },
                    405,
                    cors
                );
            }

            if (!allowed) {
                return jsonResponse(
                    { error: { code: 403, message: 'Origin ruxsat etilmagan.' } },
                    403,
                    cors
                );
            }

            const apiKey = env && typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
            if (!apiKey) {
                return jsonResponse(
                    {
                        error: {
                            code: 503,
                            message: "Serverda GEMINI_API_KEY sozlanmagan. Cloudflare Worker → Settings → Variables and Secrets bo'limiga GEMINI_API_KEY qo'shing."
                        }
                    },
                    503,
                    cors
                );
            }

            const contentLength = Number(request.headers.get('Content-Length') || 0);
            if (contentLength > MAX_BODY_BYTES) {
                return jsonResponse(
                    { error: { code: 413, message: 'Rasm hajmi juda katta (maksimal 12 MB).' } },
                    413,
                    cors
                );
            }

            let rawText;
            try {
                rawText = await request.text();
            } catch (_) {
                return jsonResponse(
                    { error: { code: 400, message: "So'rov tanasini o'qib bo'lmadi." } },
                    400,
                    cors
                );
            }

            if (rawText.length > MAX_BODY_BYTES) {
                return jsonResponse(
                    { error: { code: 413, message: 'Rasm hajmi juda katta (maksimal 12 MB).' } },
                    413,
                    cors
                );
            }

            let incoming;
            try {
                incoming = JSON.parse(rawText);
            } catch (_) {
                return jsonResponse(
                    { error: { code: 400, message: "JSON formati noto'g'ri." } },
                    400,
                    cors
                );
            }

            if (!incoming || typeof incoming !== 'object' || incoming.input === undefined) {
                return jsonResponse(
                    { error: { code: 400, message: "So'rovda 'input' maydoni yetishmayapti." } },
                    400,
                    cors
                );
            }

            const requestedModel = typeof incoming.model === 'string' ? incoming.model.trim() : '';
            const safeModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-3.1-flash-lite';

            const forwardPayload = {
                model: safeModel,
                input: incoming.input,
                store: false
            };

            if (incoming.response_format && typeof incoming.response_format === 'object') {
                forwardPayload.response_format = incoming.response_format;
            }
            if (typeof incoming.response_mime_type === 'string' && incoming.response_mime_type.trim()) {
                forwardPayload.response_mime_type = incoming.response_mime_type.trim();
            }
            if (typeof incoming.system_instruction === 'string' && incoming.system_instruction.trim()) {
                forwardPayload.system_instruction = incoming.system_instruction.trim();
            }

            if (incoming.generation_config && typeof incoming.generation_config === 'object') {
                const gc = {};
                if (typeof incoming.generation_config.temperature === 'number') {
                    gc.temperature = Math.min(2, Math.max(0, incoming.generation_config.temperature));
                }
                if (typeof incoming.generation_config.max_output_tokens === 'number') {
                    gc.max_output_tokens = Math.min(16384, Math.max(16, Math.round(incoming.generation_config.max_output_tokens)));
                }
                if (Object.keys(gc).length) {
                    forwardPayload.generation_config = gc;
                }
            }

            try {
                const upstream = await fetch(GEMINI_INTERACTIONS_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': apiKey
                    },
                    body: JSON.stringify(forwardPayload)
                });

                const upstreamText = await upstream.text();
                return new Response(upstreamText, {
                    status: upstream.status,
                    headers: {
                        'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
                        ...cors
                    }
                });
            } catch (err) {
                return jsonResponse(
                    { error: { code: 502, message: `Gemini serveriga ulanib bo'lmadi: ${(err && err.message) || 'tarmoq xatosi'}` } },
                    502,
                    cors
                );
            }
        }

        // All other routes serve static assets
        if (env && env.ASSETS) {
            return env.ASSETS.fetch(request);
        }
        return new Response('Not Found', { status: 404 });
    }
};
