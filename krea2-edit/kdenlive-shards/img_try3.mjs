import { readFileSync, writeFileSync } from 'node:fs';
const env = readFileSync('/root/video-make/clipforge/data/wan-private.env','utf8');
const KEY = env.match(/CLIPFORGE_VIDEO_API_KEY=(\S+)/)[1];
const prompt = 'Product photo of a professional black DSLR camera, exact front view, centered, whole camera fully visible, on a perfectly flat pure chroma-green background (#00FF00), even studio lighting, sharp details, no text, no watermark';
const res = await fetch('https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
  method:'POST', headers:{Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'},
  body: JSON.stringify({ model:'wan2.7-image', input:{prompt}, parameters:{n:1,size:'1280*720'} })
});
const t = await res.text();
console.log(res.status, t.slice(0,300));
if (res.ok) {
  const d = JSON.parse(t);
  writeFileSync('/tmp/opencode/imgtask.json', JSON.stringify(d));
  const url = d.output?.choices?.[0]?.message?.content?.[0]?.image || d.output?.images?.[0]?.url || d.output?.image_url;
  if (url) {
    const r = await fetch(url);
    writeFileSync('/root/video-make/krea2-edit/kdenlive-shards/gen/cam_green.png', Buffer.from(await r.arrayBuffer()));
    console.log('saved cam_green.png');
  }
}
