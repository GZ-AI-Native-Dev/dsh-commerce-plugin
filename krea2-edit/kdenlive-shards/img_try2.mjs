import { readFileSync, writeFileSync } from 'node:fs';
const env = readFileSync('/root/video-make/clipforge/data/wan-private.env','utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)[1];
const prompt = 'Product photo of a professional black DSLR camera, exact front view, centered, whole camera fully visible, on a perfectly flat pure chroma-green background (#00FF00), even studio lighting, sharp details, no text, no watermark';
const tries = [
  ['https://dashscope-intl.aliyuncs.com/api/v1', 'wan2.7-image'],
  ['https://dashscope.aliyuncs.com/api/v1', 'wanx2.1-t2i-turbo'],
];
for (const [base, model] of tries) {
  for (const ep of ['/services/aigc/multimodal-generation/generation','/services/aigc/text2image/image-synthesis']) {
    try {
      const res = await fetch(base+ep, { method:'POST', headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json','X-DashScope-Async':'enable'},
        body: JSON.stringify({ model, input:{prompt}, parameters:{n:1,size:'1280*720'} })});
      const t = await res.text();
      console.log(model, ep.slice(-30), res.status, t.slice(0,120));
      if (res.ok) { const d=JSON.parse(t); writeFileSync('/tmp/opencode/imgtask.json', JSON.stringify({base, ep, ...d})); process.exit(0); }
    } catch(e){ console.log('ERR', e.message); }
  }
}
