#!/usr/bin/env node
// 烧录字幕（libass，白字黑边底部居中，Noto Sans Thai）：node scripts/burn-subs-thai.mjs <in.mp4> <out.mp4> <subs.json>
// subs.json: [{"start":0.3,"end":2.9,"text":"..."}]；时间来自 ASR 时间戳（失败回退分镜窗口）。单次精编码 crf16/slow，同分辨率同 fps。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, outp, subsFile] = process.argv.slice(2);
const cues = JSON.parse(readFileSync(subsFile, 'utf8'));
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = (s % 60).toFixed(2).padStart(5, '0'); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${sec}`.replace('.', ','); };
const srt = cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
const srtPath = outp.replace(/\.mp4$/, '.srt'); writeFileSync(srtPath, srt);
const style = "FontName=Noto Sans Thai,FontSize=11,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1.4,Shadow=0,MarginV=22,Alignment=2";
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', inp, '-vf', `subtitles=filename=${srtPath}:force_style='${style}'`, '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-c:a', 'copy', '-movflags', '+faststart', outp], { stdio: 'inherit' });
console.log('OK ' + outp);
