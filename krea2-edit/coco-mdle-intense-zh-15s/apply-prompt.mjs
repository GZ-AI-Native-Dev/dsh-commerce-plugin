// 修正插件产出的 wan3 优化稿（人物绑定范围、瓶盖状态链、转场段），写回 job 后由 resume 触发新的付费审批。
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const jobDir = '/root/video-make/clipforge/data/harness-jobs/coco-mdle-intense-zh-15s-v1';
const jobPath = jobDir + '.json';
const job = JSON.parse(readFileSync(jobPath, 'utf8'));
let p = job.wan3Prompt;
const must = (a, b) => { if (!p.includes(a)) throw new Error('not found: ' + a.slice(0, 70)); p = p.split(a).join(b); };

must('The only woman presenter corresponds to Image 1, a young East Asian, adopting facial features, short black bob hairstyle, black square-neck cropped tank, black shorts, and black strappy sandals.',
  'The only woman presenter corresponds to Image 1; identity and clothing lock only — her face, hair and outfit are adopted from Image 1 and nothing else (never its multi-view grid, grey studio background, "Nanzhu" caption or multiple figures): young East Asian, facial features, short black bob hairstyle, black square-neck cropped tank, black shorts, and black strappy sandals.');
must('transparent glass cap, and the label/bottom printed text:',
  'transparent glass cap, and the label/bottom printed text:');
must('The scene corresponds to a modern bedroom vanity,', 'The scene is a modern bedroom vanity,');
// 瓶盖状态链：开场即开盖，瓶盖立在台面上，全程不盖回。
must('[Plot Summary]', 'CAP STATE: the glass cap is off the bottle from the first frame and stands upright on the vanity top in every shot; the gold nozzle is bare; nobody puts the cap back on.\n\n[Plot Summary]');
must('Her right hand holds the pink bottle beside her right cheek, label facing camera while she speaks to camera.',
  'Her right hand holds the pink bottle (cap off, bare gold nozzle up) beside her right cheek, label facing camera while she speaks to camera.');
must('Product anchors: pink liquid bottle, gold neck ring, clear cap.', 'Product anchors: pink liquid bottle, bare gold nozzle, cap standing on the vanity.');
must('Product anchors: left inner wrist, clear cap.', 'Product anchors: left inner wrist, bare gold nozzle.');
must('Right hand holds the bottle steady aimed at her left inner wrist; her thumb presses the nozzle once, a small fine mist appears and fades.',
  'Right hand holds the bottle upright and steady with the bare nozzle aimed down at her left inner wrist; her thumb presses the nozzle once, a small fine mist appears for an instant and fades; the bottle does not shake.');
must('Right hand holds the bottle low at chest as she lifts her left wrist to her neck side,',
  'Right hand holds the bottle low at chest as she lifts her left inner wrist to her neck side,');

p = p.replace(/\[Transitions & Cuts\]\n1→2 [^\n]*\n2→3 [^\n]*\n3→4 [^\n]*/, `[Transitions & Cuts]
- Cut 1 at 4.00s (Shot 1 to Shot 2): clean hard cut; OUT the bottle beside her right cheek, label to camera, sentence finished; IN the same right hand aiming the same bottle at her left inner wrist; LOCK same bottle, cap off, same outfit, same bob, same warm side light; CUT when the sentence is finished.
- Cut 2 at 8.00s (Shot 2 to Shot 3): clean hard cut; OUT the mist faded, bottle at her left wrist, sentence finished; IN the right hand lowering the same bottle to chest as her left wrist rises to her neck; LOCK wet patch on the left inner wrist, bottle in the right hand, same light; CUT when the sentence is finished.
- Cut 3 at 12.00s (Shot 3 to Shot 4): clean hard cut; OUT left wrist near her neck, bottle low at chest, sentence finished; IN the same right hand lifting the same bottle to upper chest, label square to camera; LOCK same bottle, same outfit, same bob, same light direction; CUT when the sentence is finished.`);
if (!p.includes('Cut 1 at 4.00s')) throw new Error('transitions not replaced');
must('label text warping or changing, bottle shape or pink liquid shifting,', 'label text warping or changing, cap on the bottle, bottle shape or pink liquid shifting,');

job.wan3Prompt = p;
job.promptEdits = [{ at: new Date().toISOString(), edits: ['人物绑定补 identity and clothing lock only 范围（根闸门 FAIL 项）', '瓶盖状态链：开场即开盖，瓶盖立在台面，喷头裸露，全程不盖回', '第 2 镜：喷头朝下对准左手腕内侧，瓶子不晃', '转场段：三条边界改为干净硬切 + OUT/IN/LOCK/CUT 状态锁'] }];
delete job.pendingApproval; job.status = 'running'; job.stage = 'prompt_gate';
writeFileSync(jobPath, JSON.stringify(job, null, 2));
writeFileSync(join(jobDir, 'wan3-prompt-fixed.txt'), p);
writeFileSync(join(jobDir, 'wan3-prompt-final.txt'), p);
console.log('patched', p.length);
