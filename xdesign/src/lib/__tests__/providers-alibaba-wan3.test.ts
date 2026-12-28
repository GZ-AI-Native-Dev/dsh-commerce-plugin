import { describe, expect, it, vi } from 'vitest'
import { AlibabaProvider } from '../providers/alibaba'

const provider = () => new AlibabaProvider({ name: 'alibaba', apiKey: 'test', baseUrl: 'https://dashscope-intl.aliyuncs.com/api/v1' })
describe('Wan 3 international async protocol', () => {
  it('submits media using synthesis path, disables non-Xcoder rewriting, and returns receipt before polling', async () => {
    const p = provider()
    const request = vi.spyOn(p as unknown as { request: (...args: unknown[]) => Promise<unknown> }, 'request').mockResolvedValue({ output: { task_id: 'receipt' } } as never)
    expect(await p.submitVideoTask({ modelId: 'wan3.0-video-prime', mode: 'image-to-video', prompt: 'Product', firstFrameUrl: 'data:image/webp;base64,AAAA', duration: 6, resolution: '1080p', aspectRatio: '9:16' })).toEqual({ taskId: 'receipt', modelId: 'wan3.0-video-prime' })
    expect(request).toHaveBeenCalledExactlyOnceWith('/services/aigc/video-generation/video-synthesis', {
      method: 'POST', headers: { 'X-DashScope-Async': 'enable' }, body: {
        model: 'wan3.0-video-prime', input: { prompt: 'Product', media: [{ type: 'first_frame', url: 'data:image/webp;base64,AAAA' }] },
        parameters: { duration: 6, resolution: '1080P', ratio: '9:16', audio: false, seed: undefined, prompt_extend: false },
      },
    })
  })
  it('rejects invalid combinations before submission', async () => {
    const p = provider()
    const request = vi.spyOn(p as unknown as { request: (...args: unknown[]) => Promise<unknown> }, 'request')
    await expect(p.submitVideoTask({ modelId: 'wan3.0-video-prime', mode: 'image-to-video', prompt: 'p', firstFrameUrl: 'first', referenceImageUrls: ['reference'] })).rejects.toThrow('不能')
    await expect(p.submitVideoTask({ modelId: 'wan3.0-video-prime', mode: 'text-to-video', prompt: 'p', duration: 31 })).rejects.toThrow('参数')
    expect(request).not.toHaveBeenCalled()
  })
  it('reads Wan errors and successful video URLs', async () => {
    const p = provider()
    const request = vi.spyOn(p as unknown as { request: (...args: unknown[]) => Promise<unknown> }, 'request')
    request.mockResolvedValueOnce({ output: { task_id: 't', task_status: 'FAILED', code: 'Denied', message: 'Denied request' } } as never)
    expect(await p.getTaskStatus('t')).toMatchObject({ status: 'failed', errorCode: 'Denied', error: 'Denied request' })
    request.mockResolvedValueOnce({ output: { task_id: 't', task_status: 'SUCCEEDED', video_url: 'https://example.com/v.mp4' } } as never)
    expect(await p.getTaskStatus('t')).toMatchObject({ status: 'completed', result: { videoUrls: ['https://example.com/v.mp4'] } })
  })
})
