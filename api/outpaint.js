import { fal } from "@fal-ai/client";

export const config = { api: { bodyParser: { sizeLimit: "5mb" } }, maxDuration: 120 };

// Best-effort per-instance throttle. For high-traffic production, replace with a
// shared KV/Redis limiter because serverless instances do not share memory.
const buckets = globalThis.__mavenzaOutpaintBuckets || (globalThis.__mavenzaOutpaintBuckets = new Map());
const WINDOW_MS = 60_000;
const LIMIT = 10;

function json(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false; // non-browser clients are still limited and validated
  try {
    const u = new URL(origin);
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    return u.host.toLowerCase() === host && (u.protocol === "https:" || u.hostname === "localhost");
  } catch { return false; }
}
function rateLimited(req) {
  // Pakai header yang diset platform Vercel. x-forwarded-for bisa dipalsukan klien.
  const ip = String(req.headers["x-vercel-forwarded-for"] || req.headers["x-real-ip"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim().slice(0, 80);
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b || now - b.start >= WINDOW_MS) b = { start: now, count: 0 };
  b.count += 1; buckets.set(ip, b);
  if (buckets.size > 2000) for (const [k, v] of buckets) if (now - v.start > WINDOW_MS) buckets.delete(k);
  return b.count > LIMIT;
}
function decodeImage(data) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!m) throw Object.assign(new Error("Gunakan gambar PNG, JPG, atau WebP yang valid."), { status: 400 });
  const raw = Buffer.from(m[2], "base64");
  if (!raw.length || raw.length > 3 * 1024 * 1024) throw Object.assign(new Error("Ukuran foto maksimal 3 MB."), { status: 413 });
  const png = raw.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpg = raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff;
  const webp = raw.subarray(0, 4).toString() === "RIFF" && raw.subarray(8, 12).toString() === "WEBP";
  if (!(png || jpg || webp)) throw Object.assign(new Error("Isi file tidak cocok dengan tipe gambar."), { status: 400 });
  return { raw, mime: m[1] };
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Method not allowed" }); }
  if (!sameOrigin(req)) return json(res, 403, { error: "Permintaan lintas situs ditolak." });
  if (rateLimited(req)) { res.setHeader("Retry-After", "60"); return json(res, 429, { error: "Batas penggunaan sementara tercapai. Tunggu sekitar satu menit sebelum mencoba lagi." }); }
  if (!process.env.FAL_KEY) return json(res, 503, { error: "AI belum dikonfigurasi. Tambahkan FAL_KEY di Vercel Environment Variables, lalu redeploy." });
  try {
    const declaredLength = Number(req.headers["content-length"] || 0);
    if (declaredLength > 5 * 1024 * 1024) return json(res, 413, { error: "Ukuran permintaan terlalu besar. Kompres foto dan coba lagi." });
    const body = req.body || {};
    if (typeof body.image !== "string") return json(res, 400, { error: "Foto tidak ditemukan." });
    const { raw, mime } = decodeImage(body.image);
    const left = Number(body.expand_left), right = Number(body.expand_right);
    if (!Number.isInteger(left) || !Number.isInteger(right) || left < 0 || right < 0 || left > 700 || right > 700 || left + right === 0) return json(res, 400, { error: "Perluasan harus 1–700 px per sisi." });
    fal.config({ credentials: process.env.FAL_KEY });
    const ext = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
    const file = new File([raw], `mavenza-input.${ext}`, { type: mime });
    const image_url = await fal.storage.upload(file);
    const result = await fal.subscribe("fal-ai/image-apps-v2/outpaint", {
      logs: false,
      pollInterval: 3000,
      input: {
        image_url, expand_left: left, expand_right: right,
        expand_top: 0, expand_bottom: 0, zoom_out_percentage: 0,
        prompt: "Extend only the empty left and right background areas. Match lighting, shadows, color, grain, depth of field, perspective and environment. Continue background naturally. Do not redraw or alter the original subject.",
        num_images: 1, output_format: "png", enable_safety_checker: true,
      },
    });
    const url = result?.data?.images?.[0]?.url;
    if (typeof url !== "string" || !/^https:\/\//.test(url)) throw new Error("Model AI tidak mengembalikan hasil gambar yang valid.");
    return json(res, 200, { image: url, requestId: result?.requestId || null });
  } catch (err) {
    const status = Number(err?.status);
    if (status === 429) { res.setHeader("Retry-After", "30"); return json(res, 429, { error: "Layanan AI sedang membatasi permintaan. Tunggu sebentar lalu coba lagi." }); }
    if (status >= 400 && status < 500) return json(res, status, { error: err.message || "Permintaan AI tidak valid." });
    if (err?.name === "AbortError" || /timeout|timed out/i.test(String(err?.message || ""))) return json(res, 504, { error: "Proses AI melewati batas waktu. Coba lagi atau gunakan mode latar blur." });
    console.error("MAVENZA outpaint failed", { name: err?.name || "Error", message: String(err?.message || "unknown").slice(0, 180) });
    return json(res, 502, { error: "Proses AI gagal. Periksa konfigurasi FAL_KEY, kuota, dan coba kembali." });
  }
}
