// AI Outpainting (gaya Canva Magic Expand) lewat Gradio Space Hugging Face.
// Menerima { image: <PNG base64>, mask: <PNG base64> } (mask: HITAM = dikunci, PUTIH = digambar AI).
// Mengembalikan { ok:true, mimeType, image:<base64> }.
//
// Model diffusers/stable-diffusion-xl-1.0-inpainting-0.1 TIDAK ada di HF Inference API
// ("inference: false"), jadi dipanggil lewat Space yang menjalankannya.
// Default: Fabrice-TIERCELIN/Inpaint (endpoint /inpaint, mask unggahan: hitam dipertahankan, putih digambar ulang).
//
// Env Vercel:
//   HF_TOKEN       (wajib)    token Hugging Face; kuota GPU gratis dihitung ke akun ini
//   HF_SPACE_URL   (opsional) default https://fabrice-tiercelin-inpaint.hf.space
//   HF_SPACE_API   (opsional) default "inpaint"
export const config = { maxDuration: 60 };

const DEFAULT_SPACE = "https://fabrice-tiercelin-inpaint.hf.space";
const PROMPT = "seamless natural extension of the room background, walls, floor, lighting, realistic photo, no people, no duplicate objects";
const NEGATIVE = "people, face, baby, body, duplicated object, blurry, distorted, mirror";
const B64 = /^[A-Za-z0-9+/=]+$/;
const MAX_B64_CHARS = 2_000_000; // masing-masing; total body Vercel maksimal 4.5 MB

function respond(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(payload);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const t = new URL(origin);
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    return t.host.toLowerCase() === host && (t.protocol === "https:" || t.hostname === "localhost");
  } catch { return false; }
}

const fail = (status, message, body) => Object.assign(new Error(message), { status, body });

// Unggah satu PNG ke Space; mengembalikan objek FileData Gradio.
async function upload(base, prefix, b64, name, token, signal) {
  const form = new FormData();
  form.append("files", new Blob([Buffer.from(b64, "base64")], { type: "image/png" }), name);
  const r = await fetch(`${base}${prefix}/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, signal });
  if (!r.ok) throw fail(r.status, "upload", (await r.text().catch(() => "")).slice(0, 200));
  const paths = await r.json();
  if (!Array.isArray(paths) || !paths[0]) throw fail(502, "upload_empty");
  return { path: paths[0], orig_name: name, meta: { _type: "gradio.FileData" } };
}

// Protokol REST Gradio: POST /call/{api} -> event_id, lalu GET /call/{api}/{event_id} (SSE).
async function callGradio(base, api, token, makeData, signal) {
  let prefix = "/gradio_api"; // Gradio 5; Gradio 4 tanpa prefix
  const probe = await fetch(`${base}${prefix}/info`, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (probe.status === 404) prefix = "";
  const data = await makeData(prefix);
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  const start = await fetch(`${base}${prefix}/call/${api}`, { method: "POST", headers, body: JSON.stringify({ data }), signal });
  if (!start.ok) throw fail(start.status, "start", (await start.text().catch(() => "")).slice(0, 200));
  const { event_id } = await start.json();
  if (!event_id) throw fail(502, "no_event");
  const stream = await fetch(`${base}${prefix}/call/${api}/${event_id}`, { headers: { Authorization: `Bearer ${token}` }, signal });
  const text = await stream.text();
  let event = "", out = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:") && event === "complete") out = JSON.parse(line.slice(5).trim());
    else if (line.startsWith("data:") && event === "error") throw fail(502, "space_error", line.slice(5, 205));
  }
  if (!out) throw fail(502, "empty", text.slice(0, 200));
  return { out, prefix };
}

async function extractImage(first, base, prefix, token, signal) {
  if (typeof first === "string") {
    const m = first.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
    return m ? { mimeType: m[1], image: m[2] } : { mimeType: "image/png", image: first };
  }
  const url = first?.url || (first?.path ? `${base}${prefix}/file=${first.path}` : "");
  if (!url) return null;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!r.ok) return null;
  return { mimeType: r.headers.get("content-type") || "image/png", image: Buffer.from(await r.arrayBuffer()).toString("base64") };
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return respond(res, 405, { error: "Method not allowed." }); }
  if (!isSameOrigin(req)) return respond(res, 403, { error: "Permintaan lintas situs ditolak." });

  const token = process.env.HF_TOKEN;
  if (!token) return respond(res, 503, { error: "HF_TOKEN belum diatur di Environment Variables Vercel." });
  const space = (process.env.HF_SPACE_URL || DEFAULT_SPACE).replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.hf\.space$/i.test(space)) return respond(res, 503, { error: "HF_SPACE_URL harus berbentuk https://nama-space.hf.space." });

  const { image, mask } = req.body || {};
  if (typeof image !== "string" || typeof mask !== "string" || !B64.test(image) || !B64.test(mask)) return respond(res, 400, { error: "Gambar atau mask tidak valid (harus PNG base64)." });
  if (image.length > MAX_B64_CHARS || mask.length > MAX_B64_CHARS) return respond(res, 413, { error: "Kanvas terlalu besar untuk dikirim ke AI." });

  const api = String(process.env.HF_SPACE_API || "inpaint").replace(/[^a-zA-Z0-9_-]/g, "");
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 55000);
  try {
    const { out, prefix } = await callGradio(space, api, token, async (prefix) => {
      const [img, msk] = await Promise.all([
        upload(space, prefix, image, "image.png", token, ctl.signal),
        upload(space, prefix, mask, "mask.png", token, ctl.signal)
      ]);
      // Urutan argumen fungsi inpaint() pada Space:
      // source_img, prompt, uploaded_mask, negative_prompt, steps, guidance, image_guidance, strength, denoising, randomize_seed, seed, debug
      return [{ background: img, layers: [], composite: null }, PROMPT, msk, NEGATIVE, 20, 7, 1.1, 0.99, 1000, true, Math.floor(Math.random() * 2147483647), false];
    }, ctl.signal);
    const result = await extractImage(out[0], space, prefix, token, ctl.signal);
    if (!result) return respond(res, 502, { error: "Space tidak mengembalikan gambar. Coba lagi." });
    return respond(res, 200, { ok: true, ...result });
  } catch (e) {
    if (e?.name === "AbortError") return respond(res, 504, { error: "Space Hugging Face melewati batas waktu 55 detik (antre GPU atau Space sedang bangun). Coba lagi; percobaan kedua biasanya lebih cepat." });
    console.error("MAVENZA outpaint failed", { status: e?.status, message: e?.message, body: e?.body });
    if (e?.status === 401 || e?.status === 403) return respond(res, 502, { error: "Hugging Face menolak token atau akses. Periksa HF_TOKEN." });
    if (e?.status === 404) return respond(res, 502, { error: "Endpoint Space tidak ditemukan. Space mungkin berubah atau mati." });
    if (e?.status === 429 || /quota|GPU/i.test(String(e?.body || ""))) return respond(res, 429, { error: "Kuota GPU gratis Hugging Face habis. Coba lagi nanti (kuota direset harian)." });
    if (e?.status === 503) return respond(res, 502, { error: "Space sedang tidur atau error. Buka halaman Space-nya untuk membangunkan, lalu coba lagi." });
    return respond(res, 502, { error: "Pemrosesan AI gagal. Lihat log fungsi Vercel untuk detailnya." });
  } finally { clearTimeout(timer); }
}
