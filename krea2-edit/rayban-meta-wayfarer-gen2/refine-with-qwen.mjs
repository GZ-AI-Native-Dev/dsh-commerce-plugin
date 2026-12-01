import { NativeEngine } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/engine.mjs';
import { resolveStandaloneConfig } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/config.mjs';
import { editReference } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/reference-images.mjs';
import { referenceRoleConnection } from '/root/.dsh/profiles/web/node_modules/dsh-clipforge-commerce/reference-set.mjs';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = dirname(fileURLToPath(import.meta.url));
const L = join(base, 'inputs/listing');
const c = await resolveStandaloneConfig({overrides:{imageTranslationMode:'off'}});
const engine = new NativeEngine();
const { apiKey, ...shown } = c.imageRefinement;
console.log('image model:', c.imageRefinement.model, c.imageRefinement.protocol, 'key:', apiKey ? 'present' : 'MISSING');

const PRESENTER_PROMPT = `Create ONE photorealistic character reference sheet on a seamless pure white studio background, wide landscape layout, with exactly four panels of the SAME ONE woman, no borders, no text anywhere. From left to right: (1) a large head-and-shoulders close-up filling the left third of the sheet, looking straight into the camera; (2) a full-body front view, standing straight, arms relaxed at her sides; (3) a full-body side profile view facing left, arms relaxed; (4) a full-body back view. Keep her identity EXACTLY as in image 1: same face shape, nose, lips, skin tone and makeup, same long straight bright crimson-red hair falling past her shoulders, same silver rings, same black leather jacket with the same zips and collar, same black top. In every panel she wears the EXACT matte black Ray-Ban Meta Wayfarer (Gen 2) Large sunglasses from image 2: matte black rectangular Wayfarer frame, clear transparent lenses, the small round camera at the front corner of the left temple, the Meta touch pad along the right temple, genuine Ray-Ban mark; the glasses never change shape or colour between panels. Add a plain black trousers and black boots for the full-body views. Even soft studio lighting, natural skin texture, sharp focus, no beauty filter. Remove every text overlay, headline, music pill, UI graphic and background scenery from image 1. Do not copy the advertisement composition. Exactly one person repeated in four views of the same sheet; no second person, no extra limbs, no watermark.`;

const PRODUCT_PROMPT = `Create ONE photorealistic product reference sheet of the Ray-Ban Meta Wayfarer (Gen 2) Large sunglasses in matte black with clear lenses, on a seamless pure white studio background, wide landscape layout, no text, no captions, no logos other than the genuine Ray-Ban mark printed on the lens and temple. Exactly four separated views arranged left to right with even spacing: (1) front view, glasses closed and lying flat, facing the camera; (2) three-quarter front view from slightly above; (3) side profile view showing the right temple with the Meta touch pad and hinge; (4) the tan leather charging case from image 3, open, with the folded matte black glasses resting inside. Keep the product EXACTLY as in images 1 and 2: matte black rectangular Wayfarer frame, clear transparent lenses, small round camera at the front corner of the left temple, thick tapered temples, genuine Ray-Ban mark. Remove every headline and text overlay from image 2. Studio product photography, soft even lighting, realistic reflections, sharp detail, correct proportions, exactly one pair of sunglasses.`;

const receipt = { model: c.imageRefinement.model, requests: 2, startedAt: new Date().toISOString(), purpose: '用户指定：用 Qwen Image 3.0 Pro 把链接商品图中的人物(#5)与商品编辑成四视图白底设定图(2048x1152)', results: {} };
mkdirSync(join(base, 'inputs/refined'), { recursive: true });
try {
  const which = process.argv[2] || 'both';
  const jobs = [];
  if (which === 'presenter' || which === 'both') jobs.push((async () => {
    const conn = referenceRoleConnection({ ...c.imageRefinement, runtime: { ...c.imageRefinement.runtime, requestTimeoutMs: Number(process.env.EDIT_TIMEOUT_MS) || c.imageRefinement.runtime?.requestTimeoutMs } }, 'presenter-turnaround');
    const t = Date.now();
    const r = await editReference(engine, conn, [join(L, 'listing-05.png'), join(L, 'listing-01.png')], PRESENTER_PROMPT, new AbortController().signal);
    const out = join(base, 'inputs/refined/presenter-turnaround.png'); writeFileSync(out, r.bytes);
    receipt.results.presenter = { out, bytes: r.bytes.length, requestId: r.requestId, ms: Date.now() - t, size: conn.options?.size };
  })());
  if (which === 'product' || which === 'both') jobs.push((async () => {
    const conn = referenceRoleConnection(c.imageRefinement, 'product-views');
    const t = Date.now();
    const r = await editReference(engine, conn, [join(L, 'listing-01.png'), join(L, 'listing-02.png'), join(L, 'listing-06.png')], PRODUCT_PROMPT, new AbortController().signal);
    const out = join(base, 'inputs/refined/product-views.png'); writeFileSync(out, r.bytes);
    receipt.results.product = { out, bytes: r.bytes.length, requestId: r.requestId, ms: Date.now() - t, size: conn.options?.size };
  })());
  const settled = await Promise.allSettled(jobs);
  receipt.errors = settled.filter(x => x.status === 'rejected').map(x => String(x.reason?.message || x.reason).split(apiKey || '###').join('[redacted]'));
  receipt.finishedAt = new Date().toISOString();
  writeFileSync(join(base, 'inputs/refined/edit-receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify(receipt, null, 1));
} finally { await engine.close?.(); }
