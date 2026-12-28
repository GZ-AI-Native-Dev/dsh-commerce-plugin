import { randomUUID } from 'node:crypto';
import { assertPublicUrl } from './ssrf-guard';
// Official temporary upload: bound to the same account, region and model.
// https://www.alibabacloud.com/help/en/model-studio/get-temporary-file-url
export async function uploadTranslationImage(bytes: Buffer, apiKey: string, region: string, model: string, signal: AbortSignal, fetchImpl: typeof fetch = fetch, baseUrl?: string) {
  const host = region === 'intl' ? 'dashscope-intl' : 'dashscope';
  const policy = await fetchImpl(`${(baseUrl || `https://${host}.aliyuncs.com/api/v1`).replace(/\/$/, '')}/uploads?action=getPolicy&model=${encodeURIComponent(model)}`, {
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, redirect: 'error', signal,
  });
  if (!policy.ok) throw new Error('Temporary upload policy rejected');
  const { data } = await policy.json();
  for (const key of ['upload_host','upload_dir','oss_access_key_id','signature','policy','x_oss_object_acl','x_oss_forbid_overwrite']) if (typeof data?.[key] !== 'string' || !data[key]) throw new Error('Invalid temporary upload policy');
  const upload = new URL(data.upload_host);
  if (upload.protocol !== 'https:' || upload.username || upload.password || !/\.oss-[a-z0-9-]+\.aliyuncs\.com$/.test(upload.hostname)) throw new Error('Invalid temporary storage host');
  await assertPublicUrl(upload.href);
  if (!/^[a-zA-Z0-9/_-]+$/.test(data.upload_dir) || data.upload_dir.includes('..')) throw new Error('Invalid temporary storage directory');
  const key = `${data.upload_dir.replace(/\/$/, '')}/${randomUUID()}.png`;
  const form = new FormData();
  for (const [name,value] of Object.entries({ OSSAccessKeyId: data.oss_access_key_id, Signature: data.signature, policy: data.policy, 'x-oss-object-acl': data.x_oss_object_acl, 'x-oss-forbid-overwrite': data.x_oss_forbid_overwrite, key, success_action_status: '200' })) form.append(name, value as string);
  form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'product.png');
  const response = await fetchImpl(upload.href, { method: 'POST', body: form, signal, redirect: 'error' });
  if (!response.ok) throw new Error('Temporary image upload failed');
  return `oss://${key}`;
}
