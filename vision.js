// Σύνδεση με Gemini Vision API (απευθείας με προσωπικό API key στον browser ή μέσω Cloudflare Worker proxy).
(() => {
  const STORE_KEY = 'akarea_vision';
  const DEFAULT_MODEL = 'gemini-3.8-flash';

  function getConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return {
        apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '',
        proxyUrl: typeof raw.proxyUrl === 'string' ? raw.proxyUrl.trim() : '',
        model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : DEFAULT_MODEL,
        paused: Boolean(raw.paused),
      };
    } catch {
      return { apiKey: '', proxyUrl: '', model: DEFAULT_MODEL, paused: false };
    }
  }

  function saveConfig({ apiKey = '', proxyUrl = '', model = DEFAULT_MODEL, paused = false }) {
    const cfg = {
      apiKey: String(apiKey || '').trim(),
      proxyUrl: String(proxyUrl || '').trim().replace(/\/+$/, ''),
      model: String(model || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
      paused: Boolean(paused),
    };
    localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
    return cfg;
  }

  function setPaused(paused) {
    const c = getConfig();
    return saveConfig({ ...c, paused: Boolean(paused) });
  }

  function clearConfig() {
    localStorage.removeItem(STORE_KEY);
  }

  function hasCredentials() {
    const c = getConfig();
    return Boolean(c.proxyUrl || c.apiKey);
  }

  function isConfigured() {
    const c = getConfig();
    return Boolean(c.proxyUrl || c.apiKey) && !c.paused;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error('Αποτυχία ανάγνωσης εικόνας.'));
      reader.readAsDataURL(blob);
    });
  }

  function parseJsonResponse(text) {
    let clean = String(text || '').trim();
    if (clean.startsWith('```')) {
      clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) clean = clean.slice(start, end + 1);
    const parsed = JSON.parse(clean);
    if (!parsed || typeof parsed !== 'object') throw new Error('Μη έγκυρη απάντηση JSON.');
    return {
      result: parsed.result || 'unclear',
      confidence: parsed.confidence || 'άγνωστη',
      seen: parsed.seen || '',
      next: parsed.next || '',
      spots: Array.isArray(parsed.spots) ? parsed.spots : [],
    };
  }

  function makeApiError(status, bodyText) {
    let apiMsg = '';
    try {
      const parsed = JSON.parse(bodyText);
      apiMsg = parsed?.error?.message || '';
    } catch {}
    const err = new Error(apiMsg || `HTTP ${status}`);
    err.status = status;
    err.details = bodyText;
    const isInvalidKey =
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID|API key not valid/i.test(bodyText || '');
    if (isInvalidKey) err.code = 'bad_key';
    else if (status === 429) err.code = 'rate_limited';
    else if (status === 404) err.code = 'bad_model';
    else err.code = 'api_error';
    return err;
  }

  async function callGemini({ prompt, encoded = [], cfg = getConfig() }) {
    if (!cfg.proxyUrl && !cfg.apiKey) {
      const e = new Error('Δεν έχουν ρυθμιστεί τα στοιχεία Vision AI.');
      e.code = 'not_configured';
      throw e;
    }

    let res;
    if (cfg.proxyUrl) {
      res = await fetch(cfg.proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: cfg.model, prompt, images: encoded }),
      });
    } else {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`;
      const parts = [
        { text: prompt },
        ...encoded.map((img) => ({ inline_data: { mime_type: img.mimeType, data: img.data } })),
      ];
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cfg.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
    }

    if (!res.ok) throw makeApiError(res.status, await res.text().catch(() => ''));
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();

    if (!text) {
      const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || 'empty';
      const e = new Error(`Κενή απάντηση από το μοντέλο (${reason}).`);
      e.code = 'empty_response';
      throw e;
    }
    return text;
  }

  async function testConnection(overrideCfg) {
    const cfg = overrideCfg || getConfig();
    const t0 = performance.now();
    const text = await callGemini({
      prompt: 'Απάντησε μόνο με JSON: {"ok":true}',
      encoded: [],
      cfg,
    });
    const ms = Math.round(performance.now() - t0);
    let ok = false;
    try {
      const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      ok = Boolean(JSON.parse(clean)?.ok);
    } catch {}
    return { ok: ok || text.length > 0, model: cfg.model, via: cfg.proxyUrl ? 'proxy' : 'direct', ms };
  }

  const client = {
    isVisionAI: true,
    limits: async () => ({ images: { maxCount: 6 } }),
    async json(prompt, { images = [] } = {}) {
      const encoded = await Promise.all(
        images.map(async (blob) => ({
          mimeType: blob.type || 'image/jpeg',
          data: await blobToBase64(blob),
        }))
      );
      const text = await callGemini({ prompt, encoded });
      return parseJsonResponse(text);
    },
  };

  window.visionAI = {
    DEFAULT_MODEL,
    getConfig,
    saveConfig,
    setPaused,
    clearConfig,
    hasCredentials,
    isConfigured,
    testConnection,
    client,
  };
})();
