# DaSiWa Unlocked 视频接口文档

部署状态：GPU4 已通过真实 EAS 文生视频、下载及音视频解码验收（北京时间 2026-11-23 11:26）。请求 5 秒、`480x864`，实际输出 `480x864`、5.175 秒，H.264 视频 + AAC 音频。首次验收服务端耗时 509 秒；实际耗时随模型加载、缓存和排队变化。桌面样片：`DaSiWa-Unlocked_5秒验收.mp4`。

## 1. URL、Token、模型

```text
基础 URL: https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test
提交 URL: https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test/v1/generate
Token: MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==
engine: dasiwa
```

所有请求必须携带：

```http
Authorization: Bearer MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==
Content-Type: application/json
```

Token 是访问凭据，只分享给获授权的调用者。生成必须 POST 完整的提交 URL，不要直接 POST 基础 URL。

模型为 NAS 既有的 ComfyUI DaSiWa Unlocked 工作流，以下权重已核对存在；当前运行于 GPU4，视频任务串行处理。它不是官方 TaoMate-H3 CLI 服务，不要使用 `engine: r1` 或 `h3` 调用此服务。

| 组件 | 权重文件 |
|---|---|
| FL2VA 基座 | `minimax_h3_fl2va_pruned_int8_convrot.safetensors` |
| Ref2VA 基座 | `minimax_h3_ref2va_pruned_int8_convrot.safetensors` |
| 文本编码器 | `qwen3vl_32b_minimax_h3_int4_convrot.safetensors` |
| 视频 VAE | `minimax_h3_video_vae_fp16.safetensors` |
| 音频 VAE | `minimax_h3_audio_vae_fp32.safetensors` |
| t2v / ref2v LoRA | `minimax_h3_taomate_t2av_3step_ema3000_rank128_bf16.safetensors` |
| i2v / fl2v / l2v LoRA | `TaoMate-H3-FL2VA-ComfyUI.safetensors` |
| Unlocked LoRA | `Minimax_H3_Unlocked_V2.safetensors` |
| Turbo LoRA | `minimax_h3_turbo_v4_step600_ema.safetensors` |

已保留 NAS 历史任务与成片；当前 GPU4 拓扑已验收的模式、尺寸与时长以本文记录为准。

## 2. 提交生成

`POST 基础URL/v1/generate`

```json
{
  "engine": "dasiwa",
  "mode": "t2v",
  "prompt": "A red lipstick stands on a white studio table. The camera slowly moves closer. Clean product shot, soft light, no people, no text, no watermark.",
  "duration": 5,
  "resolution": "480x864",
  "seed": 8301
}
```

| 参数 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `engine` | 是 | — | 固定为 `dasiwa`，防止误分流到 TaoMate |
| `mode` | 否 | `t2v` | 见下表；接口识别不等于当前卡型全部实跑通过 |
| `prompt` | 是 | — | 一个非空字符串，描述画面、动作、声音或口播 |
| `duration` | 否 | `5` | 接口校验范围 1–60 秒；本轮优先验收 5 秒，不承诺所有时长可生成 |
| `resolution` | 否 | `704x1280` | `宽x高`；两边为 32 的倍数且在 32–2048 之间。建议先用 `480x864` |
| `first_image` | 图像模式必填 | — | 单张图片 base64、data URI 或服务端有效图片路径 |
| `last_image` | 否 | — | `fl2v` 的尾帧；省略时沿用首帧 |
| `seed` | 否 | `8301` | 随机种子 |

图片不要填 Windows 本地路径；先读取并转成 base64。本 API 使用 `first_image`，不支持 `images` 多图数组。不要传 `prompts` 数组。

| mode | 接口语义 | 当前验收 |
|---|---|---|
| `t2v` | 文本生成视频 | 已通过 5 秒、480x864、H.264/AAC 实跑验收 |
| `i2v` | 首帧图生成视频 | 未在当前 L20X 拓扑实跑验收 |
| `fl2v` | 首尾帧生成视频 | 未在当前 L20X 拓扑实跑验收 |
| `ref2v` | 单图参考生成视频 | 未在当前 L20X 拓扑实跑验收 |
| `l2v` | 尾帧条件模式 | 未在当前 L20X 拓扑实跑验收 |

图生视频示例：

```json
{
  "engine": "dasiwa",
  "mode": "i2v",
  "prompt": "Preserve the product in the first frame. Slowly move the camera closer. No text, no watermark.",
  "duration": 5,
  "resolution": "480x864",
  "first_image": "data:image/jpeg;base64,<图片base64>",
  "seed": 8301
}
```

提交返回 `task_id`、`status: pending` 和相对查询路径 `check`。一次生成只 POST 一次；反复 GET 状态不是重复生成。

## 3. 查询和下载

- `GET 基础URL/v1/status/{task_id}` 查询任务。
- `GET 基础URL/v1/status` 查询历史任务摘要。
- `GET 基础URL/v1/video/{task_id}` 下载成片；必须等到 `done`。

| status | 含义 |
|---|---|
| `pending` | 排队中 |
| `loading` | 准备输入及提交工作流 |
| `generating` | ComfyUI 生成中 |
| `done` | 成功，读取 `video_size`、`elapsed`，可下载 |
| `error` | 失败，读取 `error`，不要继续等待下载 |

`video` 字段是服务端路径，不是可直接浏览的公网 URL。客户端使用下载接口并带同一个 Authorization。

## 4. Python 完整调用

```python
import time
from pathlib import Path
import requests

BASE = "https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test"
TOKEN = "MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw=="
headers = {"Authorization": f"Bearer {TOKEN}"}
payload = {
    "engine": "dasiwa", "mode": "t2v",
    "prompt": "A red lipstick on a white studio table. Slow camera push-in, soft light, no text.",
    "duration": 5, "resolution": "480x864", "seed": 8301,
}
# 图生视频时设置 mode，并补充：
# import base64
# payload["first_image"] = base64.b64encode(Path("reference.jpg").read_bytes()).decode()

r = requests.post(BASE + "/v1/generate", headers=headers, json=payload, timeout=60)
r.raise_for_status()
task_id = r.json()["task_id"]
print("task_id:", task_id)

until = time.monotonic() + 1900
while time.monotonic() < until:
    r = requests.get(BASE + f"/v1/status/{task_id}", headers=headers, timeout=60)
    r.raise_for_status()
    task = r.json()
    print(task["status"], task.get("progress", ""))
    if task["status"] == "error":
        raise RuntimeError(task.get("error", "generation failed"))
    if task["status"] == "done":
        r = requests.get(BASE + f"/v1/video/{task_id}", headers=headers, timeout=300)
        r.raise_for_status()
        Path("output.mp4").write_bytes(r.content)
        print("saved output.mp4")
        break
    time.sleep(10)
else:
    raise TimeoutError("status wait expired; keep task_id, do not blindly POST again")
```

## 5. 错误与健康

- `400/422`：空提示词、缺图、错误 mode、时长或分辨率不合法。
- `404`：任务不存在或成片文件不存在。
- `409`：任务尚未完成，不能下载。
- `503`：后端尚未就绪或不可用。
- `GET 基础URL/healthz` 的 `engines.dasiwa` 表示服务就绪；`verified` 单独记录真实视频验收，不能仅凭健康响应判断推理成功。
- 当前 t2v 样例已验证含 AAC 音频与 H.264 视频，实际时长 5.175 秒；其他模式仍以实际成片为准。
- 首次验收服务端耗时 509 秒；同输入的尺寸修复复验命中 ComfyUI 缓存，耗时 6 秒，不能作为新提示词的完整推理耗时。
- `prompt` 中的“无文字”等要求是生成指令，不是硬性过滤；本次口红样片仍出现模型生成的商品标签文字。
