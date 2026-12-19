import { fal } from "@fal-ai/client";

export const config = { api: { bodyParser: { sizeLimit: "5mb" } }, maxDuration: 120 };
const buckets = globalThis.__mavenzaOutpaintBuckets || (globalThis.__mavenzaOutpaintBuckets = new Map());
const WINDOW_MS = 60_000;
const LIMIT = 8;
function json(res, status, body) { res.setHeader("Cache-Control", "no-store"); return res.status(status).json(body); }
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try { const u = new URL(origin); const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase(); return u.host.toLowerCase() === host && (u.protocol === "https:" || u.hostname === "localhost"); } catch { return false; }
}
function rateLimited(req) {
  const ip = String(req.headers["x-vercel-forwarded-for"] || req.headers["x-real-ip"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim().slice(0, 80);
  const now = Date.now(); let b = buckets.get(ip); if (!b || now - b.start >= WINDOW_MS) b = { start: now, count: 0 };
  b.count += 1; buckets.set(ip, b); if (buckets.size > 2000) for (const [k, v] of buckets) if (now - v.start > WINDOW_MS) buckets.delete(k); return b.count > LIMIT;
}
function validateImage(data) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!m) throw Object.assign(new Error("Gunakan gambar JPG, PNG, atau WebP yang valid."), { status: 400 });
  const raw = Buffer.from(m[2], "base64"); if (!raw.length || raw.length > 3 * 1024 * 1024) throw Object.assign(new Error("Ukuran foto maksimal 3 MB untuk proses AI."), { status: 413 });
  const png = raw.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])); const jpg = raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff; const webp = raw.subarray(0, 4).toString() === "RIFF" && raw.subarray(8, 12).toString() === "WEBP";
  if (!(png || jpg || webp)) throw Object.assign(new Error("Isi foto tidak cocok dengan format file."), { status: 400 });
}
function providerMessage(err) {
  const status = Number(err?.status || err?.statusCode || err?.response?.status || 0); const detail = String(err?.message || "").replace(/https?:\/\/\S+/g, "").slice(0, 180);
  if (status === 401) return { status: 502, message: "FAL_KEY ditolak. Periksa API Key fal.ai pada Vercel lalu redeploy." };
  if (status === 403) return { status: 502, message: "Akun fal.ai tidak memiliki izin untuk model ini. Periksa akses akun dan pengaturan billing." };
  if (status === 402) return { status: 402, message: "Saldo atau kredit fal.ai tidak mencukupi. Isi saldo sebelum mencoba lagi." };
  if (status === 422) return { status: 422, message: "fal.ai menolak foto atau parameter. Coba foto JPG/PNG/WebP lain dengan resolusi yang memadai." };
  if (status === 429) return { status: 429, message: "Layanan AI sedang membatasi permintaan. Tunggu sebentar lalu coba lagi." };
  if (status >= 500) return { status: 503, message: "Layanan fal.ai sedang mengalami gangguan. Foto asli tetap aman; coba lagi beberapa saat." };
  return { status: 502, message: detail && !/api.?key|authorization|credential/i.test(detail) ? `Proses fal.ai gagal: ${detail}` : "Proses fal.ai gagal. Periksa FAL_KEY, akses model, dan saldo akun." };
}
export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Method not allowed" }); }
  if (!sameOrigin(req)) return json(res, 403, { error: "Permintaan lintas situs ditolak. Muat ulang MAVENZA lalu coba lagi." });
  if (rateLimited(req)) { res.setHeader("Retry-After", "60"); return json(res, 429, { error: "Batas penggunaan sementara tercapai. Tunggu satu menit sebelum mencoba lagi." }); }
  if (!process.env.FAL_KEY) return json(res, 503, { error: "FAL_KEY belum diatur. Tambahkan FAL_KEY di Vercel → Settings → Environment Variables, lalu redeploy." });
  try {
    if (Number(req.headers["content-length"] || 0) > 5 * 1024 * 1024) return json(res, 413, { error: "Permintaan terlalu besar. Gunakan foto maksimal 3 MB." });
    const body = req.body || {}; if (typeof body.image !== "string") return json(res, 400, { error: "Foto tidak ditemukan. Pilih ulang foto yang akan diproses." });
    validateImage(body.image);
    const left = Number(body.expand_left), right = Number(body.expand_right);
    if (!Number.isInteger(left) || !Number.isInteger(right) || left < 0 || right < 0 || left > 700 || right > 700 || left + right === 0) return json(res, 400, { error: "Ukuran perluasan tidak valid. Pilih foto portrait yang belum berformat landscape." });
    fal.config({ credentials: process.env.FAL_KEY });
    // The model accepts data URIs. Skip a separate fal storage upload to reduce failure points.
    const result = await fal.subscribe("fal-ai/image-apps-v2/outpaint", { logs: false, pollInterval: 3000, input: {
      image_url: body.image, expand_left: left, expand_right: right, expand_top: 0, expand_bottom: 0,
      zoom_out_percentage: 0,
      prompt: "Extend only the empty left and right background areas. Match lighting, shadows, color, grain, depth of field, perspective and environment. Continue the background naturally. Do not redraw or alter the original subject.",
      num_images: 1, output_format: "png", enable_safety_checker: true
    }});
    const url = result?.data?.images?.[0]?.url; if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("Model tidak mengembalikan URL gambar hasil yang valid.");
    return json(res, 200, { image: url, requestId: result?.requestId || null });
  } catch (err) {
    const mapped = providerMessage(err); if (mapped.status === 429) res.setHeader("Retry-After", "30");
    console.error("MAVENZA outpaint error", { status: err?.status || err?.statusCode || null, message: String(err?.message || "unknown").slice(0, 180) });
    return json(res, mapped.status, { error: mapped.message });
  }
}
