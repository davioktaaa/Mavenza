// Endpoint Outpainting: menerima kanvas 16:9 (foto di tengah, sisi kiri/kanan kosong),
// meminta Gemini mengisi HANYA sisi kosong, lalu mengembalikan gambar.
// Foto asli TIDAK dipakai dari hasil ini: browser menempelkan ulang piksel asli di atasnya.
export const config = { maxDuration: 60 };

// Model gambar bisa diganti lewat env tanpa mengubah kode. Pembuatan gambar Gemini
// membutuhkan project dengan billing aktif (bukan tier gratis).
const DEFAULT_MODEL = "gemini-3.1-flash-image";
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_B64_CHARS = 3_400_000; // ~2.5 MB biner; batas body Vercel Functions 4.5 MB

const PROMPT = [
  "This is a 16:9 landscape canvas. The center contains a real photograph. The left and right bands are solid magenta (#FF00FF) placeholders.",
  "Seamlessly extend only the left and right background edges to match the room lighting, floor tiles, and perspective. Do not alter the center subject.",
  "Replace every magenta pixel with a natural continuation of the photo's background. Keep the exact same canvas size and framing.",
  "Do not move, resize, retouch, restyle, crop or redraw the central photograph, its people, faces, clothing or objects. Do not add new people, text, borders or watermarks."
].join(" ");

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
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    return target.host.toLowerCase() === host && (target.protocol === "https:" || target.hostname === "localhost");
  } catch { return false; }
}

async function callGemini(endpoint, key, body, signal) {
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return respond(res, 405, { error: "Method not allowed." });
  }
  if (!isSameOrigin(req)) return respond(res, 403, { error: "Permintaan lintas situs ditolak." });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return respond(res, 503, { error: "GEMINI_API_KEY belum diatur pada Environment Variables Vercel." });

  const image = typeof req.body?.image === "string" ? req.body.image : "";
  const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "";
  if (!image || !ALLOWED_MIME.has(mimeType) || !/^[A-Za-z0-9+/=]+$/.test(image)) {
    return respond(res, 400, { error: "Gambar tidak valid. Gunakan JPEG, PNG, atau WebP." });
  }
  if (image.length > MAX_B64_CHARS) {
    return respond(res, 413, { error: "Gambar terlalu besar untuk dikirim ke AI. Perkecil kanvas lalu coba lagi." });
  }

  const model = (process.env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL).replace(/[^a-zA-Z0-9._-]/g, "");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const contents = [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType, data: image } }] }];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    let upstream = await callGemini(endpoint, key, {
      contents,
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "16:9" } }
    }, controller.signal);
    // Sebagian model menolak imageConfig: ulangi tanpa itu.
    if (upstream.status === 400) {
      upstream = await callGemini(endpoint, key, { contents, generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }, controller.signal);
    }
    if (!upstream.ok) {
      const details = await upstream.json().catch(() => ({}));
      const msg = String(details?.error?.message || "");
      console.error("MAVENZA outpaint failed", { status: upstream.status, model, message: msg.slice(0, 200) });
      if (upstream.status === 429) return respond(res, 429, { error: "Kuota Gemini habis, atau tier gratis tidak mencakup pembuatan gambar. Aktifkan billing di Google AI Studio." });
      if (upstream.status === 401 || upstream.status === 403) return respond(res, 502, { error: "Google menolak permintaan. Periksa API key dan pastikan billing aktif untuk model gambar." });
      if (upstream.status === 404) return respond(res, 502, { error: `Model gambar "${model}" tidak tersedia untuk project ini. Atur GEMINI_IMAGE_MODEL.` });
      return respond(res, 502, { error: "Layanan Gemini gambar sedang bermasalah. Coba lagi beberapa saat." });
    }
    const data = await upstream.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const out = parts.map(p => p.inlineData || p.inline_data).find(d => d && d.data);
    if (!out) return respond(res, 502, { error: "Gemini tidak mengembalikan gambar (kemungkinan ditolak filter keamanan)." });
    return respond(res, 200, { ok: true, model, mimeType: out.mimeType || out.mime_type || "image/png", image: out.data });
  } catch (error) {
    if (error?.name === "AbortError") return respond(res, 504, { error: "Gemini melewati batas waktu. Coba lagi." });
    console.error("MAVENZA outpaint network error", { name: error?.name || "Error" });
    return respond(res, 502, { error: "Koneksi server ke Google Gemini gagal." });
  } finally {
    clearTimeout(timer);
  }
}
