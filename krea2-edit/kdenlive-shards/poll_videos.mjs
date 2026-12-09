import { readFileSync, writeFileSync } from 'node:fs';
const env = readFileSync('/root/video-make/clipforge/data/wan-private.env','utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)[1];
const BASE = 'https://dashscope-intl.aliyuncs.com/api/v1';
const tasks = { bg_street:'9fd629b6-04df-45e7-a0f0-188b1339e48d', bg_city:'015479ef-2406-4a13-8009-c93ff89aaabe' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
for (const [id, tid] of Object.entries(tasks)) {
  for (let i=0;i<200;i++) {
    const r = await fetch(`${BASE}/tasks/${tid}`,{headers:{Authorization:`Bearer ${KEY}`}});
    const d = await r.json();
    const st = d.output?.task_status;
    if (i % 6 === 0) console.log(id, st);
    if (st === 'SUCCEEDED') {
      const url = d.output.video_url || d.output.results?.[0]?.url;
      const v = await fetch(url);
      writeFileSync(`gen/${id}.mp4`, Buffer.from(await v.arrayBuffer()));
      console.log('saved', id, url.slice(0,70));
      break;
    }
    if (['FAILED','CANCELED'].includes(st)) throw new Error(id + ' failed: ' + JSON.stringify(d.output).slice(0,300));
    await sleep(6000);
  }
}
