/**
 * Προαιρετικός δωρεάν proxy για Cloudflare Workers.
 * Κρατά το GEMINI_API_KEY κρυφό στον server ώστε να μπορείς να μοιράζεσαι το Akarea
 * χωρίς να μπαίνει το κλειδί στον δημόσιο κώδικα του GitHub.
 *
 * Μεταβλητές περιβάλλοντος (Secrets / Variables στο Cloudflare Worker):
 * - GEMINI_API_KEY (Secret): το API key από το Google AI Studio
 * - ALLOWED_ORIGIN (προαιρετικό, π.χ. https://nikoskoutzas-sudo.github.io)
 */

const ALLOWED_MODELS = new Set([
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
]);

function corsHeaders(origin, allowedOrigin) {
  const allow = allowedOrigin
    ? origin === allowedOrigin
      ? allowedOrigin
      : ''
    : origin || '*';
  return {
    'Access-Control-Allow-Origin': allow || 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = (env.ALLOWED_ORIGIN || '').trim();
    const headers = corsHeaders(origin, allowedOrigin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (allowedOrigin && origin !== allowedOrigin) {
      return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
        status: 403,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Missing GEMINI_API_KEY secret' }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    const model = ALLOWED_MODELS.has(body?.model) ? body.model : 'gemini-3.8-flash';
    const prompt = typeof body?.prompt === 'string' ? body.prompt.slice(0, 8000) : '';
    const images = Array.isArray(body?.images) ? body.images.slice(0, 6) : [];
    if (!prompt || !images.length) {
      return new Response(JSON.stringify({ error: 'Missing prompt or images' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    const parts = [
      { text: prompt },
      ...images.map((img) => ({
        inline_data: {
          mime_type: typeof img?.mimeType === 'string' ? img.mimeType : 'image/jpeg',
          data: typeof img?.data === 'string' ? img.data : '',
        },
      })),
    ];

    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  },
};
