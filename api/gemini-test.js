export const config = { maxDuration: 60 };
const ALLOWED_MODELS = new Set(["gemini-3.5-flash-lite"]);

function respond(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(payload);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const target = new URL(origin);
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0].trim().toLowerCase();
    return target.host.toLowerCase() === host &&
      (target.protocol === "https:" || target.hostname === "localhost");
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return respond(res, 405, { error: "Method not allowed." });
  }
  if (!isSameOrigin(req)) {
    return respond(res, 403, { error: "Permintaan lintas situs ditolak." });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return respond(res, 503, {
      error: "GEMINI_API_KEY belum diatur pada Environment Variables Vercel. Tambahkan nilainya lalu redeploy."
    });
  }

  const requested = typeof req.body?.model === "string" ? req.body.model : "gemini-3.5-flash-lite";
  const model = ALLOWED_MODELS.has(requested) ? requested : "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let lastStatus = 0;
  let useThinking = true;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const upstream = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Reply with OK only." }] }],
          generationConfig: useThinking ? { maxOutputTokens: 32, thinkingConfig: { thinkingLevel: "MINIMAL" } } : { maxOutputTokens: 32 }
        }),
        signal: controller.signal
      });
      if (upstream.ok) {
        const data = await upstream.json();
        const answer = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
        const reason = data?.candidates?.[0]?.finishReason;
        if (!answer && reason !== "MAX_TOKENS") return respond(res, 502, { error: "Gemini tidak mengembalikan respons teks. Coba lagi." });
        return respond(res, 200, { ok: true, model, message: "Koneksi berhasil." });
      }
      lastStatus = upstream.status;
      const details = await upstream.json().catch(() => ({}));
      const detailText = String(details?.error?.message || "");
      if (lastStatus === 400 && useThinking && !/api key/i.test(detailText)) { useThinking = false; continue; }
      if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403) {
        return respond(res, 502, { error: "Google menolak autentikasi atau permintaan. Periksa API key, pembatasan key, dan akses Gemini API." });
      }
      if (lastStatus === 404) {
        return respond(res, 502, { error: "Model tidak tersedia untuk proyek ini. Periksa akses model di Google AI Studio." });
      }
      if (lastStatus === 429) {
        res.setHeader("Retry-After", upstream.headers?.get?.("retry-after") || "30");
        return respond(res, 429, { error: "Kuota atau batas permintaan Gemini tercapai. Tunggu sebentar atau periksa limit proyek." });
      }
      if (![500, 502, 503, 504].includes(lastStatus) || attempt === 2) {
        console.error("MAVENZA Gemini test failed", { status: lastStatus, message: String(details?.error?.message || "upstream error").slice(0, 160) });
        return respond(res, 502, { error: "Layanan Gemini sedang bermasalah. Coba lagi beberapa saat." });
      }
    } catch (error) {
      if (error?.name === "AbortError") {
        if (attempt === 2) return respond(res, 504, { error: "Pemeriksaan Gemini melewati batas waktu setelah beberapa percobaan. Coba lagi nanti." });
      } else if (attempt === 2) {
        console.error("MAVENZA Gemini test network error", { name: error?.name || "Error" });
        return respond(res, 502, { error: "Koneksi server ke Google Gemini gagal. Periksa jaringan server." });
      }
    } finally {
      clearTimeout(timer);
    }
    await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
  }
  return respond(res, 502, { error: `Gemini belum merespons (HTTP ${lastStatus || "network"}). Coba lagi nanti.` });
}
