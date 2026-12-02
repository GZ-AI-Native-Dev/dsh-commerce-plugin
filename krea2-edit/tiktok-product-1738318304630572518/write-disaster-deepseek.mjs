/**
 * 《最后一滴水》30s 印度式无厘头泰语口播：直接用 deepseek-v4.1-flash 写泰语台词、分镜与 wan3-pe 五段提示词
 * （不走插件 commerce 编排）。输出到 outputs-gy-disaster/：plan.json、script.json、cuts.csv、prompt-th-disaster-v1.txt
 * 用法：node write-disaster-deepseek.mjs   （须从 /root/video-make 运行；读取 .env，不打印密钥）
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const outDir = join(base, 'outputs-gy-disaster');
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

const brief = `Thai (th-TH) UGC commerce ad, 30 seconds, vertical video: an over-the-top Bollywood-style melodrama parody, absurd and funny, built like a disaster movie that turns into a divine miracle and ends with a deadpan joke to camera. Exaggerated Indian-ad grammar: a triple push-in on the same shocked face, crying on the knees, dramatic slow motion of a trivial object, a heavenly light, a slow-motion hair flip, then a frozen deadpan look into the lens. Beat outline, keep this order:
1. 0-3s: Extreme close-up: the washbasin tap squeezes out one last drop of water that falls in slow motion. Then her eyes: the SAME shocked expression pushed in three times in a row (triple push-in). Meaning "No water!"
2. 3-6s: Medium shot: she kneels in front of the tap, slaps the floor twice with both hands and wails at the ceiling, tears streaming, completely over-acted. Meaning "My date is in ten minutes!"
3. 6-9s: She grabs a tall plain unbranded white shampoo bottle and stares at it like a mortal enemy; the bottle label fills the frame. Meaning "And you... need twenty minutes."
4. 9-11s: She lets go; the shampoo bottle topples over in dramatic slow motion like a funeral scene and lands with a dull thud; she turns her head away, unable to watch. Meaning "We are done."
5. 11-15s: A heavenly shaft of light from the window falls on her face; the dry-shampoo towel sachet descends from above in soft light particles and she catches it with both hands, looking up in awe, a light breeze in her hair. Meaning "Sent by an angel?"
6. 15-20s: She wipes her greasy roots with the towel in slow motion; strands of hair lift and bounce back fluffy one by one, a gentle wind in her hair. Meaning "Fluffy."
7. 20-24s: She smells her own hair with her eyes closed, delighted for two seconds, then FREEZES, opens her eyes and stares straight into the lens with a blank deadpan face. Meaning "Wait... I never washed my hair."
8. 24-30s: She holds the sachet next to her face, printed face square to camera, tilts her head with a smile and a wink; the shampoo bottle lies on the floor in the lower corner. She says the brand and product name in English as given: "lululemonster Dry Shampoo Towel", then the last line in Thai. Meaning "lululemonster Dry Shampoo Towel. Rest in peace, shampoo."
Rules: she speaks on camera with face and mouth visible in every shot (no voice-over). EVERY shot has one short spoken Thai line by her (same adult female voice). Camera: a fixed standalone camera, not held by her: no phone in hand, no selfie arm; inside a shot the only allowed camera move is the triple push-in described in beat 1; otherwise the camera does not move; no walk-in, no establishing shot. Props: only the washbasin tap, one plain unbranded white shampoo bottle, and the product sachet with its towel. She kneels and rises inside a shot. The shampoo bottle is plain white with no brand or lettering. State chain: the bottle stands until beat 4 and lies on its side in the same spot afterwards; the sachet is unopened until beat 6 where she tears it open on camera and pulls the towel out; the towel is clean until the wipe and carries the same single greyish-brown grease stain after it; her hair is sleek and shiny at the roots until the wipe and matte and fluffy afterwards. Transitions between shots are quick clean hard cuts with matching object states on both sides; every cut states its type and the visible cut condition. One woman only; same face, hair bun, outfit in every shot. No music, no on-screen text.`;

const task = `You are the screenwriter and prompt writer for a wan3.0 video generation request. Work in two steps and return ONLY one JSON object.

Step A - write the script. Write natural, colloquial, spoken Thai for each of the 8 beats (a Thai woman in her twenties talking to camera; a hysterical melodrama queen in beats 1-5, awe in beat 5, blissful in beat 6, deadpan in beat 7, cheeky wink in beat 8). Keep each line short enough to be spoken comfortably inside its beat (about 2 to 3 spoken words per second); never cut a sentence. Keep the meaning of each beat. In beat 8 she says the brand and product name in English as given: "lululemonster Dry Shampoo Towel", the rest in Thai. Also write for each beat: framing, action (concrete physical action, which hand does what, object states), delivery (on_camera or voiceover), and the transition INTO this beat from the previous beat (type, outgoing state, incoming state, visible cut condition). Transition types to use: action match cut, gaze match cut, motivated cut on a sound or a prop, straight hard cut on a matching composition. Use a type that fits the actual content.

Step B - write the final wan3 prompt text as one string, in English, following the wan3-pe five-section structure exactly, in this order and with these bracket headers:
[Core Task]
Generate an over-the-top Bollywood-style melodrama parody ad, absurd and funny: a no-water disaster that turns into a divine miracle and ends with a deadpan joke to camera; exaggerated Indian-ad grammar, tears, heavenly light, slow-motion hair flip, deadpan stare. Then the material bindings, each on its own sentence: the presenter corresponds to [Image 1], adopting face, hairstyle, dress, necklace and shoes (face/hair identity only from Image 1, one woman only); the product corresponds to [Image 2], adopting its structure, material, colour and the printed face; then \`[Image 2] printed face carries exactly, character for character: ...\` listing every printed string verbatim; then the print lock: the printed face stays flat and square to camera, gripped only by its side edges, no character re-lettered, warped, blurred or covered by fingers, hair or the towel. Then the setting. Do NOT write any duration, resolution or aspect ratio numbers in any section.
[Plot Summary]
Eight numbered nodes. Each node must start with exactly: "N. Shot N (00:0X-00:0Y sec):" using the beat times in seconds. In each node describe framing, the concrete action with object states, and the dialogue written EXACTLY in this form: The presenter says: "<Thai line>" for on-camera speech, and The presenter says (voiceover, Thai): "<Thai line>" for voice-over. State once in the first node that she speaks Thai. Do not put quoted print strings in this section. The words voiceover/narration may appear ONLY inside this section.
[Audio Style]
State that all dialogue is spoken Thai by the adult female presenter with her natural sync lip movement; list the live sound effects of each beat (a single water drop, three rising swells on the push-ins, hands slapping the floor, a long wail, a low menacing rumble on the bottle stare, a funeral-grade slow boom as the bottle topples, a soft choir-like shimmer in the heavenly light with the sachet floating down, a tear of the sachet, towel friction, a gentle wind, a record-scratch freeze in the deadpan beat, a wink chime); no music, no on-screen text.
[Transitions & Cuts]
One line per cut (7 lines), each: "Cut N->N+1 (type): outgoing state ...; incoming state ...; cut condition: the visible condition (action phase, gaze or sound) that triggers the cut."
[Camera & Core Constraints]
Fixed standalone camera, it does not move inside any shot except the triple push-in in Shot 1; no walk-in, no establishing shot, no other push-in or pull-back; vertical framing chosen per shot; one woman only in one full frame, no split screen; then the realism clause verbatim: "Hasselblad medium-format realism: real skin texture with pores, organic depth of field, fine grain, natural colour, directional daylight with physical falloff, fabric texture, natural motion blur; skin and environment exposure never too bright." then the physics clause verbatim: "Action physics: every hinge pivot of wrist, elbow and shoulder rotates continuously; grip contact points stay continuous between hand and object; movements ease in and ease out; fingers never penetrate objects."
[Negative Prompts]
Comma-separated: plastic waxy skin, CG render look, skin smoothing, overexposure, flood lighting, detached limbs, teleporting objects, second person on camera, split screen, mirror clone, character sheet layout, white studio background, phone in hand, selfie arm, camera movement, walk-in, establishing shot, on-screen text, subtitles, music, branded shampoo bottle, lettering on the shampoo bottle, packaging text re-lettered or warped, blurred packaging print, hidden stain.

Return ONLY this JSON: {"scenes":[{"shot":1,"start":0,"end":3,"framing":"...","action":"...","dialogue_th":"...","meaning_zh":"...","delivery":"on_camera|voiceover","transition":{"type":"...","outgoing":"...","incoming":"...","condition":"..."}}],"prompt":"the full prompt text with \\n line breaks"}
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
if (parsed.scenes?.length !== 8) throw new Error('expected 8 scenes, got ' + parsed.scenes?.length);
for (const s of parsed.scenes) if (!s.dialogue_th?.trim() || !parsed.prompt.includes(s.dialogue_th)) throw new Error('shot ' + s.shot + ' dialogue missing in prompt');

writeFileSync(join(outDir, `plan-${tag}.json`), JSON.stringify(parsed.scenes, null, 2));
writeFileSync(join(outDir, `prompt-th-disaster-${tag}.txt`), parsed.prompt);
writeFileSync(join(outDir, 'script.json'), JSON.stringify({ language: 'th-TH', lines: parsed.scenes.map(s => ({ shot: s.shot, text: s.dialogue_th, meaning_zh: s.meaning_zh })) }, null, 2));
writeFileSync(join(outDir, 'cuts.csv'), parsed.scenes.slice(0, -1).map(s => s.end).join(','));
for (const s of parsed.scenes) console.log(`Shot ${s.shot} ${s.start}-${s.end}s [${s.delivery}] ${s.dialogue_th}\n   ${s.meaning_zh}\n   -> ${s.transition?.type}: ${s.transition?.condition}`);
console.log('PROMPT chars=' + parsed.prompt.length);
