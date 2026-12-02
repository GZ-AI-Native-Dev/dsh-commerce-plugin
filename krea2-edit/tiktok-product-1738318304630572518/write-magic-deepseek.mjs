/**
 * 《小魔术》15s 泰语口播：直接用 deepseek-v4.1-flash 写泰语台词、分镜与 wan3-pe 五段提示词
 * （不走插件 commerce 编排）。输出到 outputs-gy-magic/：plan.json、script.json、cuts.csv、prompt-th-magic-v1.txt
 * 用法：node write-magic-deepseek.mjs   （须从 /root/video-make 运行；读取 .env，不打印密钥）
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const outDir = join(base, 'outputs-gy-magic');
mkdirSync(outDir, { recursive: true });
const tag = process.env.OUT_TAG || 'v1';

const env = {};
for (const line of readFileSync('/root/video-make/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const KEY = env.CLIPFORGE_LLM_API_KEY, BASE = env.CLIPFORGE_LLM_BASE_URL.replace(/\/+$/, ''), MODEL = env.CLIPFORGE_LLM_MODEL || 'deepseek-v4.1-flash';
const OPTS = JSON.parse(env.CLIPFORGE_LLM_OPTIONS || '{}');
if (!KEY || !BASE) { console.error('缺少脚本模型配置'); process.exit(1); }

const product = `[Image 2] is the product: a single flat sachet of lululemonster Dry Shampoo Towel (6g, 1 piece). It is a soft white pillow-shaped paper sachet; inside is a soft white non-woven towel. The printed face carries exactly these strings, character for character: the green "lululemonster" wordmark, the green title "柔·醒免洗洗发巾", "Soft · Awake Dry Shampoo Towel", "柔醒之间·蓬松与香同时发生", "深层滋养 / Deep Nourishment", "无需水洗 / Quick-Drying", "速干清爽去油 / Refreshing and Degreasing without washing", "净含量:6g / 1 PCS". Usage: tear the top open, pull the folded towel out, wipe the greasy roots; the hair becomes clean, matte and fluffy. Do not invent prices, discounts, ingredients or certifications.`;
const presenter = `[Image 1] is the presenter: one adult woman only (mid twenties, East Asian, fair skin, dark eyes, sleek black hair in a low bun with a few loose strands, small stud earrings; sheer white floral-lace mock-neck long-sleeve top with a solid white lace camisole panel, cream wide-leg trousers, black strappy heels). Her hair stays in the same low bun for the whole film. The white background and the multiple views in Image 1 are a character sheet, not a layout: the film shows only this one woman in one full frame, never the sheet, never several copies.`;
const setting = `Setting: a bright minimal vanity with a white countertop beside a window, soft daylight from the left; a washbasin tap is visible in the background.`;

const brief = `Thai (th-TH) UGC commerce ad, 15 seconds, vertical video: a playful visual-effects ad in the style of a fun kitchen-gadget TV ad where things printed on a photo card come alive and pour out of the picture into real life; light, cheeky, fast. The gag uses the product's own fragrance ingredients: a wet green lime with droplets, a white rose and white jasmine blossoms (the brand's published notes: fresh citrus and bergamot top, white rose middle, white musk base). Beat outline, keep this order:
1. 0-3s: Medium shot: she holds a white-bordered printed photo card showing a wet green lime, a white rose and white jasmine blossoms with water droplets; she taps the photo once and the ingredients pour out of the photo surface as a swirling, glowing stream of lime slices, white petals and jasmine blossoms with a spray of water droplets, flowing toward camera. Meaning "Fresh out of the picture!"
2. 3-5s: Close-up above the counter: the torn-open sachet lies on the white countertop with its folded white towel lying open beside it; the swirling stream of lime, petals and blossoms spirals down and MERGES INTO the towel as a special effect: the ingredients dissolve into the fabric with a soft green-white glow, tiny light particles and a gentle shimmer, and the towel stays white and clean, now softly scented. Nothing is left lying on the surface. Meaning "Lime, white rose, jasmine. All soaked in."
3. 5-8s: She picks up the towel with both hands, brings it to her nose and takes a slow, pleased sniff with her eyes closed, then smiles at camera. Meaning "Mmm. Smells like a garden."
4. 8-11s: Close-up: she parts her hair, shows the greasy, shiny roots, and wipes the roots once with the towel in a single stroke. Meaning "Greasy roots? No water. Just wipe."
5. 11-12s: Close-up reveal: the clean, matte, fluffy roots, the towel in her hand now carrying one greyish-brown grease stain; she lifts a lock and smells it with a pleased smile. Meaning "Fluffy and fragrant."
6. 12-15s: She holds the sachet next to her face, printed face square to camera, and says the product name, meaning "lululemonster Dry Shampoo Towel. Fluffy and fragrant at the same time."
Rules: she speaks on camera with face and mouth visible in every shot (no voice-over). EVERY shot has one short spoken Thai line by her (same adult female voice). Camera: a fixed standalone camera set on the vanity, not held by her: no phone in hand, no selfie arm; the camera does not move inside a shot; no walk-in, no establishing shot. The photo card is a plain white-bordered printed photograph held in her hand; it is a prop, never the product packaging. The merge effect must look physical and seamless: the ingredients do NOT drop or bounce off the towel; they flow into the fabric and dissolve into it, the way ink soaks into paper, with a brief soft glow and fine light particles, after which the towel looks completely white and clean. State chain: the towel is clean until the wipe and carries the same single greyish-brown grease stain in every shot after it. Transitions between shots are quick clean hard cuts with matching object states on both sides; every cut states its type and the visible cut condition. One woman only; same face, hair bun, outfit and towel in every shot. No music, no on-screen text.`;

const task = `You are the screenwriter and prompt writer for a wan3.0 video generation request. Work in two steps and return ONLY one JSON object.

Step A - write the script. Write natural, colloquial, spoken Thai for each of the 6 beats (a Thai woman in her twenties talking to camera like a friend; cheeky, light and playful throughout, like a fun magic trick). Keep each line short enough to be spoken comfortably inside its beat (about 2 to 3 spoken words per second); never cut a sentence. Keep the meaning of each beat. In beat 6 she says the brand and product name in English as given: "lululemonster Dry Shampoo Towel", the rest in Thai. Also write for each beat: framing, action (concrete physical action, which hand does what, object states), delivery (on_camera or voiceover), and the transition INTO this beat from the previous beat (type, outgoing state, incoming state, visible cut condition). Transition types to use: action match cut, gaze match cut, motivated cut on a sound or a prop, straight hard cut on a matching composition. Use a type that fits the actual content.

Step B - write the final wan3 prompt text as one string, in English, following the wan3-pe five-section structure exactly, in this order and with these bracket headers:
[Core Task]
Generate a playful Thai UGC commerce ad built like a quick magic trick: the presenter holds up a printed photo of the result, does one quick step, and the result matches the photo exactly; light, cheeky, fast. Then the material bindings, each on its own sentence: the presenter corresponds to [Image 1], adopting face, hairstyle, dress, necklace and shoes (face/hair identity only from Image 1, one woman only); the product corresponds to [Image 2], adopting its structure, material, colour and the printed face; then ${'`'}[Image 2] printed face carries exactly, character for character: ...${'`'} listing every printed string verbatim; then the print lock: the printed face stays flat and square to camera, gripped only by its side edges, no character re-lettered, warped, blurred or covered by fingers, hair or the towel. Then the setting. Do NOT write any duration, resolution or aspect ratio numbers in any section.
[Plot Summary]
Six numbered nodes. Each node must start with exactly: "N. Shot N (00:0X-00:0Y sec):" using the beat times in seconds. In each node describe framing, the concrete action with object states, and the dialogue written EXACTLY in this form: The presenter says: "<Thai line>" for on-camera speech, and The presenter says (voiceover, Thai): "<Thai line>" for voice-over. State once in the first node that she speaks Thai. Do not put quoted print strings in this section. The words voiceover/narration may appear ONLY inside this section.
[Audio Style]
State that all dialogue is spoken Thai by the adult female presenter with her natural sync lip movement; list the live sound effects of each beat (card tap with a soft pop, a flowing swirl of fruit and petals, a soft shimmer as they dissolve into the towel, a slow pleased sniff, towel friction); no music, no on-screen text.
[Transitions & Cuts]
One line per cut (5 lines), each: "Cut N->N+1 (type): outgoing state ...; incoming state ...; cut condition: the visible condition (action phase, gaze or sound) that triggers the cut."
[Camera & Core Constraints]
Fixed standalone camera, it does not move inside any shot; no walk-in, no establishing shot, no push-in or pull-back; vertical framing chosen per shot; one woman only in one full frame, no split screen; then the realism clause verbatim: "Hasselblad medium-format realism: real skin texture with pores, organic depth of field, fine grain, natural colour, directional daylight with physical falloff, fabric texture, natural motion blur; skin and environment exposure never too bright." then the physics clause verbatim: "Action physics: every hinge pivot of wrist, elbow and shoulder rotates continuously; grip contact points stay continuous between hand and object; movements ease in and ease out; fingers never penetrate objects."
[Negative Prompts]
Comma-separated: plastic waxy skin, CG render look, skin smoothing, overexposure, flood lighting, detached limbs, teleporting objects, second person on camera, split screen, mirror clone, character sheet layout, white studio background, phone in hand, selfie arm, camera movement, walk-in, establishing shot, on-screen text, subtitles, music, packaging text re-lettered or warped, blurred packaging print, hidden stain.

Return ONLY this JSON: {"scenes":[{"shot":1,"start":0,"end":4,"framing":"...","action":"...","dialogue_th":"...","meaning_zh":"...","delivery":"on_camera|voiceover","transition":{"type":"...","outgoing":"...","incoming":"...","condition":"..."}}],"prompt":"the full prompt text with \\n line breaks"}
Make the "prompt" string the complete, final, directly usable prompt; every Thai line in it must be identical to dialogue_th of the same shot.`;

const res = await fetch(BASE + '/chat/completions', { method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: MODEL, ...OPTS, messages: [{ role: 'system', content: 'You write precise, production-ready video prompts and natural Thai dialogue. You return valid JSON only.' }, { role: 'user', content: `${presenter}\n\n${product}\n\n${setting}\n\n${brief}\n\n${task}` }] }) });
const data = await res.json();
if (!res.ok) { console.error('LLM HTTP ' + res.status + ' ' + String(data.error?.message || data.message || '').slice(0, 300)); process.exit(1); }
const choice = data.choices?.[0];
console.log('finish_reason=' + choice?.finish_reason + ' usage=' + JSON.stringify(data.usage));
const raw = choice?.message?.content || '';
writeFileSync(join(outDir, `deepseek-raw-${tag}.json`), JSON.stringify(data, null, 1));
const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
if (parsed.scenes?.length !== 6) throw new Error('expected 6 scenes, got ' + parsed.scenes?.length);
for (const s of parsed.scenes) if (!s.dialogue_th?.trim() || !parsed.prompt.includes(s.dialogue_th)) throw new Error('shot ' + s.shot + ' dialogue missing in prompt');

writeFileSync(join(outDir, `plan-${tag}.json`), JSON.stringify(parsed.scenes, null, 2));
writeFileSync(join(outDir, `prompt-th-magic-${tag}.txt`), parsed.prompt);
writeFileSync(join(outDir, 'script.json'), JSON.stringify({ language: 'th-TH', lines: parsed.scenes.map(s => ({ shot: s.shot, text: s.dialogue_th, meaning_zh: s.meaning_zh })) }, null, 2));
writeFileSync(join(outDir, 'cuts.csv'), parsed.scenes.slice(0, -1).map(s => s.end).join(','));
for (const s of parsed.scenes) console.log(`Shot ${s.shot} ${s.start}-${s.end}s [${s.delivery}] ${s.dialogue_th}\n   ${s.meaning_zh}\n   -> ${s.transition?.type}: ${s.transition?.condition}`);
console.log('PROMPT chars=' + parsed.prompt.length);
