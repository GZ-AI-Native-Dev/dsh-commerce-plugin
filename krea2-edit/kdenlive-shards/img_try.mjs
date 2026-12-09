import { readFileSync, writeFileSync } from 'node:fs';
const env = readFileSync('/root/video-make/clipforge/data/wan-private.env','utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)[1];
const BASE = 'https://dashscope-intl.aliyuncs.com/api/v1';
const prompt = 'Product photo of a professional black DSLR camera, exact front view, centered, whole camera fully visible, on a perfectly flat pure chroma-green background (#00FF00), even studio lighting, sharp details, no text, no watermark, no shadows';
for (const model of ['wanx2.1-t2i-plus','qwen-image','wan2.7-image']) {
  try {
    const res = await fetch(BASE + '/services/aigc/text2image/image-synthesis', {
      method:'POST', headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json','X-DashScope-Async':'enable'},
      body: JSON.stringify({ model, input:{prompt}, parameters:{n:1,size:'1280*720'} })
    });
    const t = await res.text();
    console.log(model, res.status, t.slice(0,150));
    if (res.ok) { writeFileSync('/tmp/opencode/imgtask.json', JSON.stringify({model, ...(JSON.parse(t).output)})); break; }
  } catch(e){ console.log(model, 'ERR', e.message); }
}
