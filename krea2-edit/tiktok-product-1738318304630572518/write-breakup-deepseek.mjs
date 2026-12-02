/**
 * 《和洗发水分手》30s 泰语口播：直接用 deepseek-v4.1-flash 写泰语台词、分镜与 wan3-pe 五段提示词
 * （不走插件 commerce 编排）。输出到 outputs-gy-breakup/：plan.json、script.json、cuts.csv、prompt-th-breakup-v1.txt
 * 用法：node write-breakup-deepseek.mjs   （须从 /root/video-make 运行；读取 .env，不打印密钥）
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const outDir = join(base, 'outputs-gy-breakup');
mkdirSync(outDir, { recursive: true });
const tag = process.env.OUT_TAG || 'v1';

const env = {};
for (const line of readFileSync('/root/video-make/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const KEY = env.CLIPFORGE_LLM_API_KEY, BASE = env.CLIPFORGE_LLM_BASE_URL.replace(/\/+$/, ''), MODEL = env.CLIPFORGE_LLM_MODEL || 'deepseek-v4.1-flash';
const OPTS = JSON.parse(env.CLIPFORGE_LLM_OPTIONS || '{}');
if (!KEY || !BASE) { console.error('缺少脚本模型配置'); process.exit(1); }

const product = `[Image 2] is the product: a single flat sachet of lululemonster Dry Shampoo Towel (6g, 1 piece). It is a soft white pillow-shaped paper sachet; inside is a soft white non-woven towel. The printed face carries exactly these strings, character for character: the green "lululemonster" wordmark, the green title "柔·醒免洗洗发巾", "Soft · Awake Dry Shampoo Towel", "柔醒之间·蓬松与香同时发生", "深层滋养 / Deep Nourishment", "无需水洗 / Quick-Drying", "速干清爽去油 / Refreshing and Degreasing without washing", "净含量:6g / 1 PCS". Usage: tear the top open, pull the folded towel out, wipe the greasy roots; the hair becomes clean, matte and fluffy. Do not invent prices, discounts, ingredients or certifications.`;
const presenter = `[Image 1] is the presenter: one adult woman only (late twenties, fair skin, green-grey eyes, dark brown hair pulled back in a loose low bun with a few soft strands framing her face; peach cotton midi dress with a V-neckline trimmed in cream lace, pearl buttons down the front, cream flat shoes, a thin gold necklace with a small blue teardrop pendant). Her hair stays in the same loose low bun for the whole film. The white background and the multiple views in Image 1 are a character sheet, not a layout: the film shows only this one woman in one full frame, never the sheet, never several copies.`;
const setting = `Setting: a bright minimal vanity with a white countertop beside a window, soft daylight from the left; a plain white pump shampoo bottle with no readable brand stands on the counter, a washbasin tap is visible in the background, and a small white waste bin stands beside the vanity.`;

const brief = `Thai (th-TH) UGC commerce ad, 30 seconds, vertical video: a comedy melodrama "breaking up with my shampoo bottle", acted in the exaggerated style of an Indian TV drama (over-the-top emotion, dramatic pauses, a twist reveal, then a playful ending). Beat outline, keep this order:
1. 0-4s: Close-up: the plain white shampoo bottle stands on the vanity under a top light like an interrogation lamp; her hand enters and strokes the bottle tenderly. She speaks off camera, sad and loving, meaning "All these years... you did so much for me."
2. 4-8s: Her face in close-up, eyes wet, dramatic; the tap drips in the background. Meaning "But you're too much. You need water, you need time, and you make me wait."
3. 8-11s: Big close-up: the sachet is lifted slowly into frame beside the bottle, like a third party arriving. Meaning "And then... he appeared."
4. 11-14s: She tears the sachet open on camera, pulls the towel out and wipes the greasy roots at her parting. Meaning "No water."
5. 14-17s: Close-up of the wiping: the wiped roots turn clean, matte and fluffy under the stroke. Meaning "Six grams. Thirty seconds."
6. 17-20s: Close-up of the clean fluffy roots, then she looks to camera with a cheeky smile. Meaning "You're light. And you never make me wait."
7. 20-23s: Big close-up of the used towel: one clearly visible greyish-brown grease stain where it wiped. Meaning "The evidence is all here."
8. 23-27s: Medium shot: she drops the shampoo bottle into the waste bin and blows a small kiss toward it. Meaning "Goodbye, my love."
9. 27-30s: Closing shot: she looks to camera with a satisfied, playful smile and says the product name, meaning "lululemonster Dry Shampoo Towel. No water needed." The sachet lies flat on the vanity in front of her with its printed face to camera (she does not have to hold it up).
Rules: she speaks on camera with face and mouth visible in at least 6 shots (beats 2, 4, 5, 6, 8, 9); beats 1, 3, 7 may be her voice over the close-ups. EVERY shot has one spoken Thai line by her (same adult female voice). Camera: a fixed standalone camera set on the vanity, not held by her: no phone in hand, no selfie arm, no first-person selfie framing; the camera does not move within a shot; no walk-in, no establishing shot. She has both hands free for the tear, the wipe and the bottle drop. State chain: the towel is clean before the wipe and carries the same single greyish-brown grease mark in every shot after it; the bottle stands on the vanity until it is dropped into the bin and stays in the bin afterwards. Transitions between shots are clean hard cuts with matching object states on both sides; every cut states its type and the visible cut condition. One woman only; same face, hair bun, outfit and towel in every shot. No music, no on-screen text.`;

const task = `You are the screenwriter and prompt writer for a wan3.0 video generation request. Work in two steps and return ONLY one JSON object.

Step A - write the script. Write natural, colloquial, spoken Thai for each of the 9 beats (a Thai woman in her twenties talking to camera like a friend; melodramatic and tearful in beats 1-3, cheeky and playful from beat 6 on). Keep each line short enough to be spoken comfortably inside its beat (about 2 to 3 spoken words per second); never cut a sentence. Keep the meaning of each beat. In beat 9 she says the brand and product name in English as given: "lululemonster Dry Shampoo Towel", the rest in Thai. Also write for each beat: framing, action (concrete physical action, which hand does what, object states), delivery (on_camera or voiceover), and the transition INTO this beat from the previous beat (type, outgoing state, incoming state, visible cut condition). Transition types to use: action match cut, gaze match cut, motivated cut on a sound or a prop, straight hard cut on a matching composition. Use a type that fits the actual content.

Step B - write the final wan3 prompt text as one string, in English, following the wan3-pe five-section structure exactly, in this order and with these bracket headers:
[Core Task]
Generate a Thai comedy-melodrama UGC commerce ad in the exaggerated style of an Indian TV drama, with a twist reveal. Then the material bindings, each on its own sentence: the presenter corresponds to [Image 1], adopting face, hairstyle, dress, necklace and shoes (face/hair identity only from Image 1, one woman only); the product corresponds to [Image 2], adopting its structure, material, colour and the printed face; then ${'`'}[Image 2] printed face carries exactly, character for character: ...${'`'} listing every printed string verbatim; then the print lock: the printed face stays flat and square to camera, gripped only by its side edges, no character re-lettered, warped, blurred or covered by fingers, hair or the towel. Then the setting. Do NOT write any duration, resolution or aspect ratio numbers in any section.
[Plot Summary]
Nine numbered nodes. Each node must start with exactly: "N. Shot N (00:0X-00:0Y sec):" using the beat times in seconds. In each node describe framing, the concrete action with object states, and the dialogue written EXACTLY in this form: The presenter says: "<Thai line>" for on-camera speech, and The presenter says (voiceover, Thai): "<Thai line>" for voice-over. State once in the first node that she speaks Thai. Do not put quoted print strings in this section. The words voiceover/narration may appear ONLY inside this section.
[Audio Style]
State that all dialogue is spoken Thai by the adult female presenter with her natural sync lip movement; list the live sound effects of each beat (fabric stroke, tap drip, paper tear, towel friction, bottle drop, kiss); no music, no on-screen text.
[Transitions & Cuts]
One line per cut (8 lines), each: "Cut N->N+1 (type): outgoing state ...; incoming state ...; cut condition: the visible condition (action phase, gaze or sound) that triggers the cut."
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
if (parsed.scenes?.length !== 9) throw new Error('expected 9 scenes, got ' + parsed.scenes?.length);
for (const s of parsed.scenes) if (!s.dialogue_th?.trim() || !parsed.prompt.includes(s.dialogue_th)) throw new Error('shot ' + s.shot + ' dialogue missing in prompt');

writeFileSync(join(outDir, `plan-${tag}.json`), JSON.stringify(parsed.scenes, null, 2));
writeFileSync(join(outDir, `prompt-th-breakup-${tag}.txt`), parsed.prompt);
writeFileSync(join(outDir, 'script.json'), JSON.stringify({ language: 'th-TH', lines: parsed.scenes.map(s => ({ shot: s.shot, text: s.dialogue_th, meaning_zh: s.meaning_zh })) }, null, 2));
writeFileSync(join(outDir, 'cuts.csv'), parsed.scenes.slice(0, -1).map(s => s.end).join(','));
for (const s of parsed.scenes) console.log(`Shot ${s.shot} ${s.start}-${s.end}s [${s.delivery}] ${s.dialogue_th}\n   ${s.meaning_zh}\n   -> ${s.transition?.type}: ${s.transition?.condition}`);
console.log('PROMPT chars=' + parsed.prompt.length);
