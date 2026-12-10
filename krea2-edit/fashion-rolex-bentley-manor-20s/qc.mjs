/**
 * 成片质检：probe / look / cuts / 关键帧接触表。
 * 用法：node qc.mjs <video.mp4> <outDir>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [video, outDir] = process.argv.slice(2);
if (!video || !outDir) { console.error('usage: node qc.mjs <video> <outDir>'); process.exit(1); }
mkdirSync(outDir, { recursive: true });
const HF = '/root/video-make/openmotion/node_modules/hyperframes/bin/hyperframes.mjs';
const run = (args) => {
  try { return execFileSync(process.execPath, [HF, ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return String(e.stdout || '') + '\n' + String(e.stderr || ''); }
};
const probe = run(['measure', 'probe', video, '--json']);
const look = run(['measure', 'look', video, '--json']);
const cuts = run(['measure', 'cuts', video, '--json']);
const ffprobe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels', '-of', 'json', video], { encoding: 'utf8' });
const frames = join(outDir, 'qc-frames');
mkdirSync(frames, { recursive: true });
for (const [name, at] of [['f-01', 0.5], ['f-02', 2], ['f-03', 6], ['f-04', 10], ['f-05', 14], ['f-06', 18], ['f-07', 19.5]]) {
  try { execFileSync('ffmpeg', ['-y', '-ss', String(at), '-i', video, '-frames:v', '1', '-vf', 'scale=360:-2', join(frames, name + '.jpg')], { stdio: 'ignore' }); } catch {}
}
try { execFileSync('ffmpeg', ['-y', '-i', video, '-vf', 'fps=1,scale=240:-2,tile=5x4', '-frames:v', '1', join(frames, 'contact.jpg')], { stdio: 'ignore' }); } catch {}
const out = {
  video,
  ffprobe: JSON.parse(ffprobe),
  probe, look, cuts,
  frames: Object.fromEntries([['0.5', 0.5], ['2', 2], ['6', 6], ['10', 10], ['14', 14], ['18', 18], ['19.5', 19.5]].map(([k, v]) => [k, join(frames, 'f-' + String(v).padStart(2, '0') + '.jpg')])),
  plannedCuts: [4, 8, 12, 16],
  createdAt: new Date().toISOString(),
};
writeFileSync(join(outDir, 'qc.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));