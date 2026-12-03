// 修正插件产出的 wan3 优化稿（品牌拼写、第 3/4 镜道具状态链、转场段），写回 job 后由 resume 触发新的付费审批。
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const jobDir = '/root/video-make/clipforge/data/harness-jobs/dry-shampoo-towel-th-15s-v1';
const jobPath = jobDir.replace(/\/$/, '') + '.json';
const job = JSON.parse(readFileSync(jobPath, 'utf8'));
let p = job.wan3Prompt;
const must = (a, b) => { if (!p.includes(a)) throw new Error('not found: ' + a.slice(0, 60)); p = p.split(a).join(b); };

must('lulumonster', 'lululemonster');

must('End cue: Towel finishes its last pass along the part; roots look dry and lifted.',
  'End cue: Towel finishes its last pass along the part; roots look dry and lifted; the right hand lowers the towel out of the bottom of the frame and lays it on the vanity top.');
must('Opening (motivated cut): Sachet enters at chest with printed front flat to lens; left fingers hold a fluffy strand. Right hand raises the sachet at chest, printed front flat to lens; left fingers hold one fluffy strand; she smiles.',
  'Opening (motivated cut): the same sachet, still in her left hand from Shot 2, is raised to chest height with the printed front flat to lens. Left hand raises the sachet at chest, printed front flat to lens; the right hand\'s fingers hold one fluffy strand at the crown; she smiles at the lens; the used white towel lies flat on the vanity top in the lower part of the frame.');
must('- Shot 3 → Shot 4 boundary: Opening (motivated cut): Sachet enters at chest with printed front flat to lens; left fingers hold a fluffy strand.',
  '- Shot 3 → Shot 4 boundary: clean hard cut; OUT the towel lowering out of the bottom of the frame onto the vanity, sentence finished; IN the sachet in the same left hand rising to chest height; LOCK roots dry and lifted, sachet still in the left hand, same outfit, same bun, same left daylight; CUT when the sentence is finished.');

const cuts = `[Transitions & Cuts]
- Shot 1 → Shot 2 boundary: clean hard cut; OUT right fingers pinching the small oily strand at the crown, sentence finished; IN her left hand holding the pre-torn sachet by its side edge with the right fingers on the folded towel at the open top; LOCK roots still oily and flat, same outfit, same bun, same left daylight; CUT when the sentence is finished.
- Shot 2 → Shot 3 boundary: action match cut on the towel; OUT the opened white towel held clear of the sachet, sentence finished; IN the same white towel arriving at the hairline and centre part; LOCK roots still oily before the first stroke, same towel, same light direction; CUT when the sentence is finished and the towel is fully out of the sachet.`;
p = p.replace(/\[Transitions & Cuts\]\n- Shot 1 → Shot 2 boundary:[^\n]*\n- Shot 2 → Shot 3 boundary:[^\n]*\n- Shot 3 → Shot 4 boundary:/, cuts + '\n- Shot 3 → Shot 4 boundary:');
if (!p.includes(cuts)) throw new Error('transitions not replaced');

must('Packaging print lock (verbatim, copy exactly): lululemonster.',
  'Packaging print lock (verbatim, copy exactly, every string in quotes kept stroke for stroke): "lululemonster" / "柔·醒免洗洗发巾" / "Soft · Awake" / "Dry Shampoo Towel" / "柔醒之间·蓬松与香同时发生" / "深层滋养" / "Deep Nourishment" / "无需水洗" / "Quick-Drying" / "速干清爽去油" / "Refreshing and Degreasing without washing" / "净含量：6g" / "1 PCS".');

if (/lulumonster/.test(p)) throw new Error('misspelling remains');
job.wan3Prompt = p;
job.promptEdits = [{ at: new Date().toISOString(), edits: ['品牌名 lulumonster→lululemonster（3 处）', '第 3 镜尾：右手把毛巾放到画面下方梳妆台上', '第 4 镜：包装仍由第 2 镜起的左手举起，右手捏发缕；毛巾在画面下方台面', '转场段：三条边界改为干净硬切 + OUT/IN/LOCK/CUT 状态锁', '印刷锁定段补全全部包装文字'] }];
writeFileSync(jobPath, JSON.stringify(job, null, 2));
writeFileSync(join(jobDir, 'wan3-prompt-fixed.txt'), p);
writeFileSync(join(jobDir, 'wan3-prompt-final.txt'), p);
console.log('patched', p.length);
