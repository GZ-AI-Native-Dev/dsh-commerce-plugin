import { describe, it, expect, vi } from 'vitest';
import sharp from 'sharp';
import { decodeProductImage, boundedImageResponse } from '../product-image-input';
import { uploadTranslationImage } from '../dashscope-upload';
vi.mock('../ssrf-guard', () => ({ assertPublicUrl: vi.fn(async()=>{}), safeFetch: vi.fn() }));
import { safeFetch } from '../ssrf-guard';
describe('direct product images',()=>{
 it('normalizes local image data and public image responses to project PNGs',async()=>{
  const bytes=await sharp({create:{width:12,height:8,channels:3,background:'#ff3300'}}).jpeg().toBuffer();
  const local=await decodeProductImage({data:bytes.toString('base64'),mime:'image/jpeg'});
  expect((await sharp(local.bytes).metadata()).format).toBe('png');expect(local.originalUrl).toBeUndefined();
  vi.mocked(safeFetch).mockResolvedValueOnce(new Response(new Uint8Array(bytes)));
  const remote=await decodeProductImage({url:'https://cdn.example/p.jpg'});
  expect(remote.originalUrl).toBe('https://cdn.example/p.jpg');expect(remote.bytes.equals(local.bytes)).toBe(true);
 });
 it('rejects fake image content, ambiguous inputs and oversized downloads',async()=>{
  await expect(decodeProductImage({data:Buffer.from('secret text').toString('base64'),mime:'image/png'})).rejects.toThrow();
  await expect(decodeProductImage({url:'https://cdn.example/p.png',data:'AAAA'})).rejects.toThrow();
  await expect(boundedImageResponse(new Response('x',{headers:{'content-length':String(21*1024*1024)}}))).rejects.toThrow();
 });
 it('uploads local images through the official model-bound OSS policy without forwarding the API key to OSS',async()=>{
  const fetchImpl=vi.fn().mockResolvedValueOnce(Response.json({data:{upload_host:'https://test.oss-ap-southeast-1.aliyuncs.com',upload_dir:'dashscope-instant/account/job',oss_access_key_id:'temporary-id',signature:'signature',policy:'policy',x_oss_object_acl:'private',x_oss_forbid_overwrite:'true'}})).mockResolvedValueOnce(new Response('',{status:200}));
  const result=await uploadTranslationImage(Buffer.from('image'),'api-secret','intl','qwen-mt-image-2.0',new AbortController().signal,fetchImpl);
  expect(fetchImpl.mock.calls[0][0]).toContain('uploads?action=getPolicy&model=qwen-mt-image-2.0');
  expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer api-secret');
  expect(fetchImpl.mock.calls[1][1].headers).toBeUndefined();
  const form=fetchImpl.mock.calls[1][1].body as FormData;
  expect(Array.from(form.keys()).at(-1)).toBe('file');expect(form.get('x-oss-object-acl')).toBe('private');
  expect(result).toBe(`oss://${form.get('key')}`);
 });
 it('does not upload to an untrusted host returned by a malformed policy',async()=>{
  const f=vi.fn().mockResolvedValueOnce(Response.json({data:{upload_host:'https://evil.example',upload_dir:'dir',oss_access_key_id:'id',signature:'s',policy:'p',x_oss_object_acl:'private',x_oss_forbid_overwrite:'true'}}));
  await expect(uploadTranslationImage(Buffer.from('x'),'key','intl','qwen-mt-image-2.0',new AbortController().signal,f)).rejects.toThrow();expect(f).toHaveBeenCalledTimes(1);
 });
});
