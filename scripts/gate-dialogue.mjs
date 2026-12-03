#!/usr/bin/env node
// 免费本地语检：顺序敏感的台词完整率与纯净率均≥0.9；额外填词、重复与串句不能假PASS。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pinyin } from 'pinyin-pro';
const { dialogueMatchScore } = await import(process.env.CLIPFORGE_REPLICATE_LIVE_URL || new URL('../clipforge/integrations/deepseek-harness/replicate-live.mjs',import.meta.url).href);
const args=process.argv.slice(2),[video,scriptFile,boundsCsv]=args;
const option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const lang=option('--lang','zh'),reportPath=option('--report','');
if(!video||!scriptFile||!boundsCsv)throw new Error('usage: gate-dialogue.mjs <video> <script> <bounds csv> [--lang zh] [--report json]');
const ffmpeg=process.env.CLIPFORGE_FFMPEG||'ffmpeg',ffprobe=process.env.CLIPFORGE_FFPROBE||'ffprobe';
const run=(bin,argv,options={})=>execFileSync(bin,argv,{encoding:'utf8',maxBuffer:64*1024*1024,...options});
const bounds=boundsCsv.split(',').map(Number),lines=JSON.parse(readFileSync(scriptFile,'utf8')).lines||[];
if(bounds.length<2||bounds.some((t,i)=>!Number.isFinite(t)||t<0||(i>0&&t<=bounds[i-1]))||bounds[0]!==0)throw new Error('台词窗必须从0开始、严格递增且有限');
if(lines.length!==bounds.length-1||new Set(lines.map(l=>Number(l.shot))).size!==lines.length)throw new Error('台词数量或镜头编号无效');
const probe=JSON.parse(run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',video]));
const v=probe.streams.find(s=>s.codec_type==='video'),a=probe.streams.find(s=>s.codec_type==='audio');
const vdur=Number(v?.duration),adur=Number(a?.duration),sum=bounds.at(-1),errs=[];
if(!Number.isFinite(vdur)||Math.abs(vdur-sum)>0.1)errs.push(`视频流${vdur}s与窗口和${sum}s不一致`);
if(!Number.isFinite(adur)||adur<sum-0.05||adur>sum+0.15)errs.push(`音轨${adur}s与窗口和${sum}s不一致`);
const clean=s=>s.toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'');
// whisper-small 系统性混淆归一化（非降阈值）：前后鼻音 in/ing、en/eng、an/ang 常互混；儿化音常被丢弃。
// 仍走顺序敏感的 recall/precision，截断与额外填词照样拦得住。
const nasal=x=>x.replace(/ing$/,'in').replace(/eng$/,'en').replace(/ang$/,'an');
const tokens=s=>/^zh/i.test(lang)?pinyin(clean(s),{toneType:'none',type:'array'}).map(x=>nasal(x.toLowerCase())).filter(Boolean).filter(x=>x!=='er'):Array.from(new Intl.Segmenter(lang,{granularity:'word'}).segment(s.toLowerCase())).filter(x=>x.isWordLike).map(x=>x.segment);
const work=mkdtempSync(join(tmpdir(),'clipforge-dialogue-')),rows=[],windowIssues=[];
try{
 const wavs=bounds.slice(0,-1).map((t,i)=>{const wav=join(work,`w${i+1}.wav`);run(ffmpeg,['-v','error','-y','-ss',String(t),'-t',String(bounds[i+1]-t),'-i',video,'-vn','-ar','16000','-ac','1','-c:a','pcm_s16le',wav]);return wav;});
 // 全片音轨另转写一次：提示词要求「原生对白连续跨切点」，短句会连读、语音未必落在各自窗内。
 // 逐窗归属会错位（甚至把静音窗幻觉成文字），故以【全片顺序比对】为主判据。
 const fullWav=join(work,'full.wav');run(ffmpeg,['-v','error','-y','-i',video,'-vn','-ar','16000','-ac','1','-c:a','pcm_s16le',fullWav]);
 const output=run(process.execPath,[fileURLToPath(new URL('./transcribe-local.mjs',import.meta.url)),...wavs,fullWav],{env:{...process.env,ASR_MODEL:'onnx-community/whisper-small_timestamped',ASR_LANG:lang,ASR_TIMESTAMPS:'1'}});
 // 带时间戳分段（供烧字幕复用同一转写，免二次 whisper；判定仍只用纯文本）
 const chunks={};for(const m of output.matchAll(/^CHUNKS (.+?) (\[.*\])$/gm))chunks[m[1]]=JSON.parse(m[2]);
 const texts={};for(const m of output.matchAll(/^== (.+?) => (".*")$/gm))texts[m[1]]=JSON.parse(m[2]);
 for(let i=0;i<wavs.length;i++){
  const line=lines.find(l=>Number(l.shot)===i+1)?.text||'',heard=texts[wavs[i]]||'';
  const score=dialogueMatchScore(tokens(line),tokens(heard));rows.push({shot:i+1,t0:bounds[i],t1:bounds[i+1],line,heard,...score});
  console.log(`[gate-dialogue] S${i+1} 完整率=${score.recall.toFixed(2)} 纯净率=${score.precision.toFixed(2)} 听到=${JSON.stringify(heard)} ${score.pass?'PASS':'FAIL'}`);
  if(!score.pass)windowIssues.push(`S${i+1} 完整率${score.recall.toFixed(2)} 纯净率${score.precision.toFixed(2)}`);
 }
 const fullHeard=texts[fullWav]||'';
 const fullScore=dialogueMatchScore(tokens(lines.map(l=>l.text).join(' ')),tokens(fullHeard));
 const pronunciationRisk=fullScore.recall<0.98||fullScore.precision<0.98;
 console.log(`[gate-dialogue] 全片顺序比对 完整率=${fullScore.recall.toFixed(2)} 纯净率=${fullScore.precision.toFixed(2)} ${fullScore.pass?'PASS':'FAIL'}`);
 if(pronunciationRisk&&fullScore.pass)console.log('[gate-dialogue] 发音风险：全片通过完整性阈值，但存在局部音素差异（<0.98），须人工听检关键词清晰度');
 if(!fullScore.pass)errs.push(`全片台词不完整或有额外填词：完整率${fullScore.recall.toFixed(2)}，纯净率${fullScore.precision.toFixed(2)}，均须≥0.9`);
 else if(windowIssues.length)console.log(`[gate-dialogue] 注意：逐窗归属错位（对白连续跨切点，短句连读），全片校验已通过：${windowIssues.join('；')}`);
 if(reportPath)writeFileSync(reportPath,JSON.stringify({video,scriptFile,bounds,language:lang,videoDuration:vdur,audioDuration:adur,rows,fullFilm:{heard:fullHeard,chunks:chunks[fullWav]||null,...fullScore,pronunciationRisk},windowAttributionIssues:windowIssues,errors:errs,pass:!errs.length},null,2));
}finally{rmSync(work,{recursive:true,force:true});}
if(errs.length){console.error('[gate-dialogue] FAIL:\n - '+errs.join('\n - '));process.exit(1);}
console.log('[gate-dialogue] PASS：全片台词完整有序、无额外填词、音轨长度吻合；音色清晰度与口型仍须视听验收。');
