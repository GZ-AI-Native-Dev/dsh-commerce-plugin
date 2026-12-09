import { readFileSync, writeFileSync } from 'node:fs';
const env = readFileSync('/root/video-make/clipforge/data/wan-private.env','utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)[1];
const prompt = 'Product photo of a professional black DSLR camera, exact front view, centered, whole camera fully visible, on a perfectly flat pure chroma-green background (#00FF00), even studio lighting, sharp details, no text, no watermark';
const body = { model:'wan2.7-image', input:{ messages:[{ role:'user', content:[{ text: prompt }] }] }, parameters:{ size:'1280*720', n:1 } };
const res = await fetch('https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
  method:'POST', headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'},
  body: JSON.stringify(body)
});
const t = await res.text();
console.log(res.status, t.slice(0,400));
if (res.ok) {
  const d = JSON.parse(t);
  const c = d.output?.choices?.[0]?.message?.content;
  const img = Array.isArray(c) ? c.find(x=>x.image||x.image_url) : null;
  const url = img?.image || img?.image_url || d.output?.image_url;
  if (url) {
    const r = await fetch(url);
    writeFileSync('gen/cam_green.png', Buffer.from(await r.arrayBuffer()));
    console.log('saved', url.slice(0,80));
  } else console.log('no url');
}
