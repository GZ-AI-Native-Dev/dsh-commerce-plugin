// web-promote-image-physics skill 回归：① SKILL.md 的示例 ≤200 字符且通过预检；② 每类易错点都能被拦住；③ CLI 退出码与输出稳定。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkWebPromoteImagePrompt, preflight, DEVICES, ORIENTATIONS, SOURCES, DEFAULT_MAX_CHARS } from '../skills/web-promote-image-physics/preflight.mjs';

const harness = fileURLToPath(new URL('../', import.meta.url));
const skill = join(harness, 'skills', 'web-promote-image-physics');
const skillMd = readFileSync(join(skill, 'SKILL.md'), 'utf8');
const examples = [...skillMd.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
const FRONT = examples[0];
const ANGLED = examples[1];
const check = (prompt, patch = {}) => checkWebPromoteImagePrompt({ prompt, device: 'desktop-web', orientation: 'front', ...patch });
const errorCodes = (result) => result.errors.map((e) => e.code);
const noteCodes = (result) => result.notes.map((n) => n.code);

test('SKILL.md 示例：独立简短 ≤200 字符，正面与斜放两种方案都通过预检', () => {
  assert.equal(DEVICES.length, 3);
  assert.deepEqual(ORIENTATIONS, ['front', 'angled']);
  assert.equal(DEFAULT_MAX_CHARS, 200);
  assert.equal(examples.length, 2);
  for (const [prompt, orientation] of [[FRONT, 'front'], [ANGLED, 'angled']]) {
    assert.ok(prompt.length <= 200, `示例 ${prompt.length} 字符超过 200`);
    const result = check(prompt, { orientation, brief: { headline: orientation === 'front' ? 'ALL YOUR CREATION.' : 'LINK IN.' } });
    assert.equal(result.ok, true, result.errors.map((e) => e.message).join('\n'));
    assert.deepEqual(result.errors, []);
  }
  assert.ok(skillMd.includes('独立于其他模式'));
  assert.ok(skillMd.includes('200'));
  assert.ok(skillMd.includes('艺术方向'));
});

test('正面方案：不能混入倾斜/透视，也不能缺少正面与水平垂直约束', () => {
  const conflict = check('Angled three-quarter laptop, straight-on, level rectangular screen; upright page, [Image 1] edge to edge native ratio, contact shadow, no phone.');
  assert.equal(conflict.ok, false);
  assert.ok(errorCodes(conflict).includes('orientation-tilt'));
  assert.ok(errorCodes(conflict).includes('orientation-conflict'));

  const vary = check('Front-facing laptop, straight-on, level rectangular screen; vary perspective, [Image 1] edge to edge native ratio, contact shadow.');
  assert.ok(errorCodes(vary).includes('orientation-tilt'));

  const noFront = check(FRONT.replace('Front-facing laptop, straight-on, ', 'A laptop, '));
  assert.ok(errorCodes(noFront).includes('orientation-missing-front'));

  const noLevel = check(FRONT.replace('level rectangular screen', 'screen'));
  assert.ok(errorCodes(noLevel).includes('orientation-missing-level'));

  // 明确否定倾斜/透视/手机不应被误判。
  const negated = check('Front-facing laptop, straight-on, level rectangular screen. [Image 1] fills screen flat edge to edge native ratio. Sunlit desk, contact shadow. No tilt, no perspective, no phone.');
  assert.equal(negated.ok, true, negated.errors.map((e) => e.message).join('\n'));
  const commaNeg = check('No phone, front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.');
  assert.equal(commaNeg.ok, true, commaNeg.errors.map((e) => e.message).join('\n'));
  const commaBad = check('No phone, angled laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.');
  assert.ok(errorCodes(commaBad).includes('orientation-tilt'), '逗号后的肯定倾斜不能被前面的 No 吞掉');
});

test('斜放方案：屏幕、边框和 UI 必须共用透视，不能要求正面平直', () => {
  const flatUi = check('Three-quarter laptop, screen plane, bezel and UI share one perspective, upright page, [Image 1] edge to edge native ratio, contact shadow.', { orientation: 'angled' });
  assert.equal(flatUi.ok, false);
  assert.ok(errorCodes(flatUi).includes('angled-front-flat-ui'));
  assert.ok(errorCodes(flatUi).includes('orientation-conflict'));

  const noConsistency = check('Three-quarter laptop, [Image 1] fills screen edge to edge native ratio, contact shadow.', { orientation: 'angled' });
  assert.ok(errorCodes(noConsistency).includes('angled-missing-consistency'));

  const noAngle = check('Laptop, screen plane, bezel and UI share one perspective, [Image 1] edge to edge native ratio, contact shadow.', { orientation: 'angled' });
  assert.equal(noAngle.ok, true, noAngle.errors.map((e) => e.message).join('\n'));
  assert.ok(noteCodes(noAngle).includes('angled-no-angle'));
});

test('艺术方向字段可保留，但含倾斜/透视词时正面模式拦住、逐字文案必须出现', () => {
  const tiltBrief = check(FRONT, { brief: { headline: 'ALL YOUR CREATION.', styleNotes: 'Angled three-quarter hero composition, dramatic shadows' } });
  assert.equal(tiltBrief.ok, false);
  assert.ok(errorCodes(tiltBrief).includes('brief-artdirection-tilt'));

  const nested = check(FRONT, { brief: { artDirections: [{ composition: 'Tilted diagonal framing with laptop at 3/4' }] } });
  assert.ok(errorCodes(nested).includes('brief-artdirection-tilt'));

  const angledBrief = check(ANGLED, { orientation: 'angled', brief: { styleNotes: 'Three-quarter angled hero composition', headline: 'LINK IN.' } });
  assert.equal(angledBrief.ok, true, angledBrief.errors.map((e) => e.message).join('\n'));
  assert.ok(noteCodes(angledBrief).includes('brief-artdirection-angle'));

  const userPerspective = check(FRONT, { brief: { headline: 'ALL YOUR CREATION.', valueRationale: 'From the user perspective this saves setup time.' } });
  assert.equal(userPerspective.ok, true, userPerspective.errors.map((e) => e.message).join('\n'));

  const missingHeadline = check(FRONT, { brief: { headline: 'MAKE IT REAL.' } });
  assert.ok(errorCodes(missingHeadline).includes('copy-headline-missing'));
  const withHeadline = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio; desk, contact shadow; headline "Make It Real." exact.', { brief: { headline: 'make it real.' } });
  assert.equal(withHeadline.ok, true, withHeadline.errors.map((e) => e.message).join('\n'));
});

test('屏幕比例与设备语境易错点', () => {
  const noProp = check(FRONT.replace(' edge to edge native ratio', ''));
  assert.ok(errorCodes(noProp).includes('screen-proportion-missing'));

  const stretched = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] stretched across screen, contact shadow.');
  assert.ok(errorCodes(stretched).includes('screen-distortion'));

  const mini = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] as a floating mini screenshot, edge to edge native ratio, contact shadow.');
  assert.ok(errorCodes(mini).includes('screen-distortion'));

  const desktopPhone = check('Front-facing laptop with a smartphone beside it, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.');
  assert.ok(errorCodes(desktopPhone).includes('device-phone-forbidden'));

  const remoteNoPhone = check('Front-facing laptop and desktop monitor, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.', { device: 'remote-phone-control' });
  assert.ok(errorCodes(remoteNoPhone).includes('device-phone-missing'));

  const remoteNoDesktop = check('Front-facing smartphone, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.', { device: 'remote-phone-control' });
  assert.ok(errorCodes(remoteNoDesktop).includes('device-desktop-missing'));

  const remoteOk = check('Front-facing smartphone controlling a laptop behind it, straight-on, level rectangular screens; [Image 1] edge to edge native ratio, contact shadow.', { device: 'remote-phone-control' });
  assert.equal(remoteOk.ok, true, remoteOk.errors.map((e) => e.message).join('\n'));

  const mobileNoPhone = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.', { device: 'mobile-app' });
  assert.ok(errorCodes(mobileNoPhone).includes('device-phone-missing'));

  const mobileOk = check('Front-facing smartphone, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.', { device: 'mobile-app' });
  assert.equal(mobileOk.ok, true, mobileOk.errors.map((e) => e.message).join('\n'));

  const mobileWithDesktop = check('Front-facing smartphone with a laptop behind it, straight-on, level rectangular screens; [Image 1] edge to edge native ratio, contact shadow.', { device: 'mobile-app' });
  assert.equal(mobileWithDesktop.ok, true, mobileWithDesktop.errors.map((e) => e.message).join('\n'));
  assert.ok(noteCodes(mobileWithDesktop).includes('device-desktop-distraction'));
});

test('物体物理与来源绑定易错点', () => {
  const floating = check('Floating laptop, front-facing, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, contact shadow.');
  assert.ok(errorCodes(floating).includes('physics-floating'));

  const floatingNegated = check('Front-facing laptop resting on desk, straight-on, level rectangular screen; [Image 1] edge to edge native ratio, no floating objects, contact shadow.');
  assert.equal(floatingNegated.ok, true, floatingNegated.errors.map((e) => e.message).join('\n'));

  const impossible = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio; curved screen and morphing keyboard, contact shadow.');
  assert.ok(errorCodes(impossible).includes('physics-impossible'));

  const noContact = check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio; on wooden desk with keyboard.');
  assert.equal(noContact.ok, true, noContact.errors.map((e) => e.message).join('\n'));
  assert.ok(noteCodes(noContact).includes('physics-contact-missing'));

  const noReference = check(FRONT.replace('[Image 1]', 'the interface'));
  assert.ok(errorCodes(noReference).includes('reference-missing'));

  // 无网站截图的原创新插画：显式 --source original 才放行，且仍检查设备物理与语境。
  const original = check('1970s剪纸拼贴海报。正面平视：木桌上正面显示器，前方支架上竖直正面手机，同一平面，屏幕四边水平垂直，接触阴影。界面等比铺满，两设备间点状锁链连线。标题「离开电脑，继续工作」。', { device: 'remote-phone-control', source: 'original' });
  assert.equal(original.ok, true, original.errors.map((e) => e.message).join('\n'));
  assert.equal(original.stats.source, 'original');
  const originalBad = check('斜放笔记本，屏幕四边水平垂直，手机界面等比铺满。', { device: 'remote-phone-control', source: 'original' });
  assert.ok(errorCodes(originalBad).includes('orientation-tilt'));
  const badSource = check(FRONT, { source: 'collage' });
  assert.ok(errorCodes(badSource).includes('source-invalid'));
  assert.deepEqual(SOURCES, ['screenshot', 'original']);

  const chinese = check('正面平视的笔记本电脑，屏幕四边水平垂直、规整矩形；[Image 1] 按原始比例等比铺满屏幕；放在木桌上，有接触阴影，标题“全程掌控”。');
  assert.equal(chinese.ok, true, chinese.errors.map((e) => e.message).join('\n'));
  const chineseTilt = check('斜放的笔记本电脑，屏幕四边水平垂直；[Image 1] 按原始比例等比铺满屏幕；放在木桌上，有接触阴影。');
  assert.ok(errorCodes(chineseTilt).includes('orientation-tilt'));
});

test('提示词结构：200 字上限、拒绝拼接其他模式长规则、重复/否定/套路词提示', () => {
  const tooLong = check(`${FRONT} ${'x'.repeat(20)}`);
  assert.ok(errorCodes(tooLong).includes('prompt-too-long'));

  const customLimit = check(FRONT, { maxChars: 150 });
  assert.ok(errorCodes(customLimit).includes('prompt-too-long'));

  const legacy = check(`${FRONT} [Core Task] Screen-content rule`);
  assert.ok(errorCodes(legacy).includes('prompt-not-independent'));

  const repeatedClause = 'Keep the screen flat and proportional with native ratio edge to edge';
  const dupe = check(`${FRONT} ${repeatedClause}. ${repeatedClause}.`, { maxChars: 400 });
  assert.ok(noteCodes(dupe).includes('prompt-duplicate'));

  const negSpam = check('Front-facing laptop, straight-on, level rectangular screen; no tilt, no phone, no floating, without glow, never blur, [Image 1] edge to edge native ratio, contact shadow.');
  assert.ok(noteCodes(negSpam).includes('prompt-negatives'));

  const cliche = check(`${FRONT.replace('No tilt, no phone.', '')} Dribbble showcase.`, { maxChars: 400 });
  assert.ok(noteCodes(cliche).includes('prompt-showcase-cliche'));

  const legacyNeg = check(FRONT, { negative: 'SCREEN_CONTENT_RULE no distortion' });
  assert.ok(noteCodes(legacyNeg).includes('negative-legacy-block'));

  const empty = check('   ');
  assert.deepEqual(errorCodes(empty), ['prompt-empty']);

  const badDevice = check(FRONT, { device: 'tablet-only' });
  assert.ok(errorCodes(badDevice).includes('device-invalid'));
  const badOrientation = check(FRONT, { orientation: 'upside-down' });
  assert.ok(errorCodes(badOrientation).includes('orientation-invalid'));

  // 别名可用，且交叉调用不会因正则全局状态产生漂移。
  assert.equal(preflight({ prompt: FRONT, device: 'desktop-web' }).ok, true);
  assert.equal(check('Front-facing laptop, straight-on, level rectangular screen; [Image 1] edge to edge native ratio; on wooden desk, contact shadow.').ok, true);
  assert.equal(check(FRONT).ok, true);
});

test('命令行：PASS 退出 0，FAIL 退出 1，配置错误退出 2，支持 --json 与 stdin', () => {
  const dir = mkdtempSync(join(tmpdir(), 'web-promote-image-physics-'));
  const promptPath = join(dir, 'prompt.txt');
  writeFileSync(promptPath, FRONT);
  const badPath = join(dir, 'bad.txt');
  writeFileSync(badPath, `${FRONT} ${'z'.repeat(50)}`);
  const briefPath = join(dir, 'brief.json');
  writeFileSync(briefPath, JSON.stringify({ headline: 'ALL YOUR CREATION.', styleNotes: 'Angled three-quarter hero composition' }));
  const cli = join(skill, 'preflight.mjs');

  const pass = spawnSync(process.execPath, [cli, '--prompt', promptPath, '--device', 'desktop-web', '--orientation', 'front', '--json'], { encoding: 'utf8' });
  assert.equal(pass.status, 0, pass.stderr);
  const parsed = JSON.parse(pass.stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.stats.chars, FRONT.length);
  assert.ok(parsed.stats.chars <= 200);

  const fail = spawnSync(process.execPath, [cli, '--prompt', badPath, '--json'], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.ok(JSON.parse(fail.stdout).errors.some((e) => e.code === 'prompt-too-long'));

  const failText = spawnSync(process.execPath, [cli, '--prompt', badPath], { encoding: 'utf8' });
  assert.equal(failText.status, 1);
  assert.match(failText.stdout, /预检 FAIL/);
  assert.match(failText.stdout, /prompt-too-long|超过上限 200/);

  const briefFail = spawnSync(process.execPath, [cli, '--prompt', promptPath, '--brief', briefPath], { encoding: 'utf8' });
  assert.equal(briefFail.status, 1);
  assert.match(briefFail.stdout, /艺术方向字段含倾斜\/透视词/);

  const stdin = spawnSync(process.execPath, [cli, '--prompt', '-', '--json'], { input: FRONT, encoding: 'utf8' });
  assert.equal(stdin.status, 0, stdin.stderr);

  const originalPromptPath = join(dir, 'original.txt');
  writeFileSync(originalPromptPath, '正面平视的正面显示器与前方支架上的正面手机，同一平面，四边水平垂直，接触阴影，界面等比铺满，接触阴影。');
  const originalCli = spawnSync(process.execPath, [cli, '--prompt', originalPromptPath, '--device', 'remote-phone-control', '--source', 'original', '--json'], { encoding: 'utf8' });
  assert.equal(originalCli.status, 0, originalCli.stdout + originalCli.stderr);
  assert.equal(JSON.parse(originalCli.stdout).stats.source, 'original');

  const unknown = spawnSync(process.execPath, [cli, '--bogus'], { encoding: 'utf8' });
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /未知参数/);

  const missing = spawnSync(process.execPath, [cli], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /缺少 --prompt/);

  const badJsonPath = join(dir, 'bad.json');
  writeFileSync(badJsonPath, '{not json');
  const badJson = spawnSync(process.execPath, [cli, '--prompt', promptPath, '--brief', badJsonPath], { encoding: 'utf8' });
  assert.equal(badJson.status, 2);
});
