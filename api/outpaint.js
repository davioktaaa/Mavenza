// AI Inpainting/Outpainting (gaya Canva Magic Expand).
// Menerima: { image: <PNG base64>, mask: <PNG base64> }  (mask: HITAM = dikunci, PUTIH = diisi AI)
// Mengembalikan: { ok:true, mimeType, image:<base64> }
//
// CATATAN PENTING: model diffusers/stable-diffusion-xl-1.0-inpainting-0.1 TIDAK dideploy di
// Hugging Face Inference API (model card: "inference: false"). Satu-satunya jalur HF adalah
// memanggil Gradio Space yang menjalankan model itu. Env yang dipakai:
//   HF_TOKEN       (wajib)  token Hugging Face (Settings > Access Tokens, role "read")
//   HF_SPACE_URL   (wajib)  mis. https://NAMAKAMU-sdxl-inpaint-api.hf.space
//   HF_SPACE_API   (opsional, default "predict")  api_name endpoint Gradio
//   HF_SPACE_SECRET(opsional) dikirim sebagai argumen pertama jika Space memintanya
export const config = { maxDuration: 60 };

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

// Protokol REST Gradio: POST /call/{api} -> event_id, lalu GET /call/{api}/{event_id} (SSE).
async function callGradio(base, api, data, token, signal) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  let prefix = "/gradio_api"; // Gradio 5; Gradio 4 memakai tanpa prefix
  let start = await fetch(`${base}${prefix}/call/${api}`, { method: "POST", headers, body: JSON.stringify({ data }), signal });
  if (start.status === 404) {
    prefix = "";
    start = await fetch(`${base}/call/${api}`, { method: "POST", headers, body: JSON.stringify({ data }), signal });
  }
  if (!start.ok) throw Object.assign(new Error("start"), { status: start.status, body: (await start.text().catch(() => "")).slice(0, 200) });
  const { event_id } = await start.json();
  if (!event_id) throw Object.assign(new Error("no_event"), { status: 502 });
  const stream = await fetch(`${base}${prefix}/call/${api}/${event_id}`, { headers: { Authorization: `Bearer ${token}` }, signal });
  const text = await stream.text();
  let event = "", out = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:") && event === "complete") out = JSON.parse(line.slice(5).trim());
    else if (line.startsWith("data:") && event === "error") throw Object.assign(new Error("space_error"), { status: 502, body: line.slice(5, 205) });
  }
  if (!out) throw Object.assign(new Error("empty"), { status: 502 });
  return out;
}

// Hasil Space bisa berupa string base64/data-URI, atau objek file {url}/{path}.
async function extractImage(first, base, token, signal) {
  if (typeof first === "string") {
    const m = first.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
    return m ? { mimeType: m[1], image: m[2] } : { mimeType: "image/png", image: first };
  }
  const url = first?.url || (first?.path ? `${base}/gradio_api/file=${first.path}` : "");
  if (!url) return null;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!r.ok) return null;
  return { mimeType: r.headers.get("content-type") || "image/png", image: Buffer.from(await r.arrayBuffer()).toString("base64") };
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return respond(res, 405, { error: "Method not allowed." }); }
  if (!isSameOrigin(req)) return respond(res, 403, { error: "Permintaan lintas situs ditolak." });

  const token = process.env.HF_TOKEN, space = (process.env.HF_SPACE_URL || "").replace(/\/+$/, "");
  if (!token || !space) return respond(res, 503, { error: "HF_TOKEN dan HF_SPACE_URL belum diatur di Environment Variables Vercel." });
  if (!/^https:\/\/[a-z0-9-]+\.hf\.space$/i.test(space)) return respond(res, 503, { error: "HF_SPACE_URL harus berbentuk https://nama-space.hf.space." });

  const { image, mask } = req.body || {};
  if (typeof image !== "string" || typeof mask !== "string" || !B64.test(image) || !B64.test(mask)) return respond(res, 400, { error: "Gambar atau mask tidak valid (harus PNG base64)." });
  if (image.length > MAX_B64_CHARS || mask.length > MAX_B64_CHARS) return respond(res, 413, { error: "Kanvas terlalu besar untuk dikirim ke AI." });

  const api = String(process.env.HF_SPACE_API || "predict").replace(/[^a-zA-Z0-9_-]/g, "");
  const data = [
    process.env.HF_SPACE_SECRET || "",
    `data:image/png;base64,${image}`, `data:image/png;base64,${mask}`,
    PROMPT, NEGATIVE, 7.5, 20, 0.99, "EulerDiscreteScheduler"
  ];
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 55000);
  try {
    const result = await callGradio(space, api, data, token, ctl.signal);
    const out = await extractImage(result[0], space, token, ctl.signal);
    if (!out) return respond(res, 502, { error: "Space tidak mengembalikan gambar. Periksa HF_SPACE_API dan format output Space." });
    return respond(res, 200, { ok: true, ...out });
  } catch (e) {
    if (e?.name === "AbortError") return respond(res, 504, { error: "Space Hugging Face melewati batas waktu (mungkin antre atau GPU sedang tidur). Coba lagi." });
    console.error("MAVENZA outpaint failed", { status: e?.status, message: e?.message, body: e?.body });
    if (e?.status === 401 || e?.status === 403) return respond(res, 502, { error: "Hugging Face menolak token/akses. Periksa HF_TOKEN dan apakah Space bersifat privat." });
    if (e?.status === 404) return respond(res, 502, { error: "Endpoint Space tidak ditemukan. Periksa HF_SPACE_URL dan HF_SPACE_API." });
    if (e?.status === 429) return respond(res, 429, { error: "Kuota GPU Hugging Face habis. Tunggu atau gunakan akun dengan kuota lebih besar." });
    return respond(res, 502, { error: "Pemrosesan AI gagal. Lihat log fungsi Vercel untuk detailnya." });
  } finally { clearTimeout(timer); }
}
