import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const failures = [];
const pass = (label) => console.log(`PASS  ${label}`);
const fail = (label, detail) => { failures.push(label); console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`); };

for (const file of ['package.json', 'vercel.json', 'manifest.webmanifest']) {
  try { JSON.parse(await readFile(resolve(root, file), 'utf8')); pass(`${file} valid JSON`); }
  catch (e) { fail(`${file} valid JSON`, e.message); }
}

for (const file of ['api/gemini-test.js', 'api/outpaint.js']) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, file)], { encoding: 'utf8' });
  if (result.status === 0) pass(`${file} syntax`); else fail(`${file} syntax`, result.stderr || result.stdout);
}

const html = await readFile(resolve(root, 'index.html'), 'utf8');
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
if (!inlineScripts.length) fail('inline application script found');
for (let i = 0; i < inlineScripts.length; i++) {
  const temp = resolve(root, `.inline-check-${i}.js`);
  const { writeFile, unlink } = await import('node:fs/promises');
  await writeFile(temp, inlineScripts[i][1]);
  const result = spawnSync(process.execPath, ['--check', temp], { encoding: 'utf8' });
  await unlink(temp);
  if (result.status === 0) pass(`inline JavaScript ${i + 1} syntax`); else fail(`inline JavaScript ${i + 1} syntax`, result.stderr || result.stdout);
}

const checks = [
  ['Portrait ke Landscape tidak memakai ext/detail tak terdeklarasi', !html.includes('ext.width=ext.height=detail.width')],
  ['Pratinjau gambar memakai querySelector pada elemen yang belum masuk DOM', html.includes('controls.querySelector("#"+id)') && html.includes('rename.querySelector("#resultName")')],
  ['Pratinjau gagal mencatat console.error', html.includes('[MAVENZA] Pratinjau gagal dimuat:')],
  ['AI Outpaint menempelkan ulang foto asli dengan feather', html.includes('compositeOriginalOverAI') && html.includes('/api/outpaint')],
  ['no browser-side Gemini API key field', !/id="aiKey"/.test(html)],
  ['Gemini check uses server endpoint', html.includes('/api/gemini-test')],
  ['output preview and editor are present', html.includes('resultPreview') && html.includes('resultTextEditor')],
  ['Vault supports open/edit', html.includes('data-v="open"')],
  ['no deprecated Gemini 2.x model IDs', !/gemini-2\.[0-9]/.test(html)],
  ['service worker cache version is present', /const C="mavenza-[^"]+"/.test(await readFile(resolve(root, 'sw.js'), 'utf8'))],
  ['preview includes inline image controls', html.includes('editImageApply') && html.includes('editBrightness')],
  ['preview supports direct text editing', html.includes('Terapkan perubahan teks')],
  ['result rename control exists', html.includes('resultName')],
  ['Vault opens saved files for editing', html.includes('R={name:r.name,blob:r.blob')],
  ['no client-side Gemini key input or storage', !html.includes('id="aiKey"') && !html.includes('sessionStorage.setItem(AI_KEY_STORE') && !/AIza[0-9A-Za-z_-]{20,}/.test(html)],
  ['privacy notice distinguishes local and AI processing', html.includes('mengirim berkas yang dipilih ke penyedia terkait')],
  ['Smart Extend does not claim unavailable external AI service', !html.includes('https://fal.ai/tools/image-extender') && html.includes('bukan AI generatif')],
  ['Smart Extend redraws original source at native size as final center layer', html.includes('x.drawImage(im,left,0,sourceW,sourceH)') && html.includes('tanpa filter, crop, scale, atau transparansi')],
  ['Smart Extend exports PNG', html.includes('c.toBlob(b=>b?ok(b):no(Error("Gagal membuat PNG. Coba kurangi resolusi foto.")),"image/png")')],
  ['Gemini transient failures are retried', (await readFile(resolve(root, 'api/gemini-test.js'), 'utf8')).includes('attempt < 3')]
];
for (const [label, ok] of checks) ok ? pass(label) : fail(label);

// Check IDs in markup and local asset references.
const ids = [...html.matchAll(/\bid=[\"']([^\"']+)[\"']/g)].map(m => m[1]).filter(id => !id.includes('$'));
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) fail('HTML IDs are unique', [...new Set(duplicates)].join(', ')); else pass('HTML IDs are unique');
const localRefs = [...html.matchAll(/\b(?:src|href)=[\"'](\/[^\"']+)[\"']/g)].map(m => m[1]).filter(v => v !== '/');
const missingRefs = [];
for (const ref of localRefs) {
  try { await readFile(resolve(root, `.${ref}`)); } catch { missingRefs.push(ref); }
}
if (missingRefs.length) fail('local asset references exist', missingRefs.join(', ')); else pass('local asset references exist');

// Exercise the Gemini server route without making a network request.
try {
  const { default: geminiHandler } = await import('../api/gemini-test.js');
  const makeRes = () => ({ headers: {}, statusCode: 200, payload: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.statusCode = n; return this; },
    json(v) { this.payload = v; return this; }
  });
  const oldKey = process.env.GEMINI_API_KEY;
  const oldFetch = globalThis.fetch;
  const req = { method: 'POST', headers: { origin: 'https://mavenza.test', host: 'mavenza.test' }, body: { model: 'gemini-3.5-flash-lite' } };
  try {
    delete process.env.GEMINI_API_KEY;
    let res = makeRes(); await geminiHandler(req, res);
    if (res.statusCode === 503) pass('Gemini endpoint safely reports missing server key'); else fail('Gemini endpoint missing-key handling');
    process.env.GEMINI_API_KEY = 'test-key-not-real';
    let calls = 0;
    globalThis.fetch = async (_url, options) => {
      calls += 1;
      if (options.headers['x-goog-api-key'] !== 'test-key-not-real') throw new Error('API key header missing');
      if (calls === 1) return { ok: false, status: 503, json: async () => ({ error: { message: 'temporary overload' } }) };
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }) };
    };
    res = makeRes(); await geminiHandler(req, res);
    if (res.statusCode === 200 && res.payload?.ok && calls === 2 && !JSON.stringify(res.payload).includes('test-key')) pass('Gemini endpoint retries transient overload without exposing API key');
    else fail('Gemini endpoint retry/success path');
    res = makeRes(); await geminiHandler({ ...req, method: 'GET' }, res);
    if (res.statusCode === 405) pass('Gemini endpoint rejects unsupported methods'); else fail('Gemini endpoint method guard');
    res = makeRes(); await geminiHandler({ ...req, headers: { origin: 'https://attacker.example' } }, res);
    if (res.statusCode === 403) pass('Gemini endpoint rejects cross-origin requests'); else fail('Gemini endpoint origin guard');
  } finally {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    globalThis.fetch = oldFetch;
  }
} catch (e) { fail('Gemini endpoint unit checks', e.message); }

// Workspace editor regression checks.
const layoutChecks = [
  ['workspace layout editor is present', /id=\"layoutEditor\"/.test(html)],
  ['dashboard sections have stable layout IDs', ['welcome','stats','quick','recent','custom'].every(k => html.includes(`id=\"block-${k}\"`))],
  ['dashboard sections can be reordered', /data-move=\"block\"/.test(html) && /LAYOUT\.blocks/.test(html)],
  ['tool cards can be hidden and restored', /data-toggle=\"tool\"/.test(html) && /hiddenTools/.test(html)],
  ['custom dashboard sections can be added', /id=\"customBlockAdd\"/.test(html) && /customBlocks\.push/.test(html)],
  ['custom dashboard content is rendered as text', /title\.textContent=item\.title/.test(html) && /body\.textContent=item\.body/.test(html)],
  ['layout preferences persist locally', /LS\.s\(\"mz_layout\",LAYOUT\)/.test(html)],
];
for (const [name, ok] of layoutChecks) ok ? pass(name) : fail(name);

const v6Checks = [
  ['floating mascot UI and controls are removed', !/id="mv"|id="mt"|id="mi"|id="bb"/.test(html)],
  ['clean responsive workspace styling is present', html.includes('max-width:1160px') && html.includes('grid-template-columns:repeat(4,minmax(0,1fr))')],
  ['legacy mascot runtime is removed', !/MAVRÉX|Maskot|id="mv"|id="mt"/.test(html)],
];
for (const [name, ok] of v6Checks) ok ? pass(name) : fail(name);

const filePanelChecks = [
  ['selected-file panel renders image thumbnails', /file-preview-list/.test(html) && /URL\.createObjectURL\(file\)/.test(html)],
  ['selected files can be removed individually', /data-file-remove/.test(html) && /files\.splice\(Number\(remove\.dataset\.fileRemove\),1\)/.test(html)],
  ['all selected files can be cleared', /data-file-clear/.test(html) && /if\(clear\)files\.length=0/.test(html)],
  ['file selection updates the native FileList', /input\.files=dt\.files/.test(html)],
];
for (const [name, ok] of filePanelChecks) ok ? pass(name) : fail(name);

const v7Checks = [
  ['Gemini client waits long enough for server retries', html.includes('abort(),55000)')],
  ['Gemini route falls back when thinking config is rejected', (await readFile(resolve(root, 'api/gemini-test.js'), 'utf8')).includes('useThinking = false')],
  ['service worker never returns an empty response and skips /api', (await readFile(resolve(root, 'sw.js'), 'utf8')).includes('Response.error()') && (await readFile(resolve(root, 'sw.js'), 'utf8')).includes('/api/')],
];
for (const [name, ok] of v7Checks) ok ? pass(name) : fail(name);

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll static checks passed. Browser and live-provider checks must still be run in deployment.');
}
