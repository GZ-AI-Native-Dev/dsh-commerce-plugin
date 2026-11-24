# Krea2 图像接口文档

更新：2026-11-23，北京时间。四种模式均已通过真实 EAS 提交、查询、下载与图片检查。

## 1. 固定 URL 与 Token

Base URL（所有接口路径追加在这个地址后面）：

```text
https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test
```

Token：

```text
MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==
```

每个请求，包括查询和图片下载，都需要：

```http
Authorization: Bearer MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==
```

此 Token 可直接调用服务，只分享给需要访问的同事，不要放到公开仓库或网页前端。

## 2. 模型与模式

共用官方 **Krea2 Turbo BF16** 底模、Qwen3VL 4B FP8 scaled 文本/视觉编码器和 Qwen Image VAE，运行在 GPU4。不是 Raw 底模，不加载 KNP 改版。已移除额外串联的 JEV 输入/输出内容审查。

| 任务来源 | 能力 | 请求方式 | 模式参数 | 编辑 LoRA | 默认步数 |
|---|---|---|---|---|---|
| 组长原任务 | 通用文生图 | `POST /v1/krea2/t2i` | 不传 `mode` | 无 | 8 |
| 组长原任务 | 原画布图像编辑 | `POST /v1/krea2/edit` | `legacy` | Identity Edit v1.1 | 12 |
| 同事追加 | 保持人物身份的编辑 | `POST /v1/krea2/edit` | `identity_v2` | Identity Edit V2 | 8 |
| 同事追加 | 通用指令编辑 | `POST /v1/krea2/edit` | `general_v2` | General Edit V2 | 8 |

四种模式不是四个独立 GPU 服务，执行任务共用一个队列。V2 没有替换原画布 v1.1。

固定采样：Comfy CFG=1、Euler、simple、denoise=1、每任务一张图。编辑 LoRA 强度固定为 1，一次只选一种。原编辑 grounding=1024；V2 grounding=768、aligned reference。

## 3. 接口与参数

### 3.1 文生图

```http
POST /v1/krea2/t2i
Content-Type: application/json
```

完整提交 URL：

```text
https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test/v1/krea2/t2i
```

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `prompt` | string | 是 | — | 去除首尾空白后不能为空，最多 4096 字符 |
| `seed` | integer | 否 | 随机 | 0～9223372036854775807；固定 seed 便于复现 |
| `steps` | integer | 否 | 8 | 1～30；Turbo 推荐从 8 步开始 |
| `width` | integer | 否 | 1024 | 256～2048，64 的倍数 |
| `height` | integer | 否 | 1024 | 256～2048，64 的倍数 |
| `style` | string | 否 | `none` | `none` 为普通出图；`darkbrush` 为官方墨水风格 |

输出像素最多 4×1024×1024。JSON 请求最多 64 KiB。不传 `model`、`mode`、`cfg`、`lora` 或工作流字段；未知字段返回 422。

```json
{
  "prompt": "A beautiful fictional adult East Asian woman, approximately 28 years old, long dark hair, wearing a blue sweater, neutral gray background, soft studio light, realistic portrait, chest-up composition.",
  "seed": 42,
  "steps": 8,
  "width": 1024,
  "height": 1024,
  "style": "none"
}
```

墨水风格将 `style` 改为 `darkbrush`。服务自动加载官方 `krea2_darkbrush.safetensors`，强度 1，并追加 `monochrome ink wash style` 触发词。该风格已实际出图验证。

### 3.2 图像编辑

```http
POST /v1/krea2/edit
Content-Type: multipart/form-data
```

完整提交 URL：

```text
https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test/v1/krea2/edit
```

上传一张图片文件，其他参数为表单文本。不要用 JSON 或 base64 字符串代替 `image` 文件；使用 requests/curl 时由客户端自动生成 multipart boundary，不要手写 Content-Type。

| 参数 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `image` | 是 | — | 一张 PNG/JPEG/WEBP 文件；最多 20 MiB、16×1024×1024 像素；不接受动画或损坏图像 |
| `prompt` | 是 | — | 编辑指令，非空、最多 4096 字符 |
| `mode` | 否 | `legacy` | `legacy` / `identity_v2` / `general_v2` |
| `seed` | 否 | 随机 | 0～9223372036854775807 |
| `steps` | 否 | 由模式决定 | 1～30；legacy 默认 12，两个 V2 默认 8 |
| `output_sizing` | 否 | `source_ratio` | `source_ratio` / `source_exact` |
| `ref_boost` | 否 | Identity V2=1；General V2=4 | 仅 V2 接受，0.5～5；legacy 不要传此字段 |

尺寸规则：

- 三种编辑模式均先按约 1.5×1024×1024 像素缩放参考图，宽高四舍五入到 64 的倍数，再进行推理。
- `source_ratio`：输出上述推理尺寸，因 64 对齐，宽高比可能略有变化；1024×1024 原图实测输出 1280×1280。
- `source_exact`：同样先按上述尺寸推理，**最后才将结果缩放回原图像素尺寸**，不是按原始尺寸直接推理。原尺寸以 EXIF 方向校正后为准。
- 实测 768×1024 原图：推理 1088×1472，`source_exact` 最终输出 768×1024。
- 这里不接受 `width`、`height`、`style`、任意 LoRA、URL、服务器文件路径或多图字段。

示例指令：

| 模式 | 指令 |
|---|---|
| `legacy` | `Keep the same adult woman and blue sweater. Place her in a sunlit library with bookshelves behind her.` |
| `identity_v2` | `Keep the identity of the same adult woman. Change her sweater to green and place her in a bright modern office.` |
| `general_v2` | `Change only the blue sweater to red. Keep the same person, face, pose and gray background.` |

Identity V2 更适合保持身份并改变衣服/场景；General V2 更适合直接描述要修改的对象。保持身份不是逐像素不变，仍需检查实际成图。

### 3.3 查询、下载与信息

| 请求 | 用途 |
|---|---|
| `GET /v1/krea2/tasks/{id}` | 查询任务状态 |
| `GET /v1/krea2/images/{id}` | 下载已完成任务的 PNG 图片 |
| `GET /v1/krea2/loras` | 查看可用编辑 LoRA 与风格 |
| `GET /v1/krea2/info` | 查看服务、队列和模型常驻状态 |
| `GET /v1/models` | 统一模型列表，包含其他已部署服务 |

提交成功返回 HTTP **202** 和任务 JSON，不会立即返回图片。关键字段是 **`id` 和 `state`**，不是 `task_id` / `status`。

```json
{
  "id": "860e6c870b8ec5a60cbfa56823bd20df",
  "state": "queued",
  "mode": "general_v2",
  "seed": 42,
  "steps": 8,
  "output_sizing": "source_ratio",
  "style": "none",
  "dimensions": {
    "inference": {"width": 1280, "height": 1280},
    "output": {"width": 1280, "height": 1280},
    "source": {"width": 1024, "height": 1024}
  },
  "image_url": null
}
```

查询状态：`queued` → `running` → `done`；出错为 `failed`，详情在 `error`。

完成时 `image_url` 为 `/v1/krea2/images/{id}`，下载地址必须使用 **Base URL + image_url**。不要用会丢掉 `/api/predict/coder390_test` 前缀的 URL 拼接方式。返回 PNG 二进制，不是 JSON/base64。

`elapsed_seconds` 是任务执行耗时，不含等待队列的时间；各时间字段为北京时间 UTC+8。`source_exact` 任务还会返回 `output_resize_only: true`。

## 4. 完整 Python 示例：生成原图，再分别编辑

客户端安装依赖：

```bash
python -m pip install requests
```

保存以下代码并运行，将在当前目录生成原图和三种编辑结果。URL、Token 已固定，直接调用远程服务，不要求本机有 GPU。

```python
import mimetypes
import time
from pathlib import Path

import requests

BASE = "https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test"
TOKEN = "MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw=="
session = requests.Session()
session.headers["Authorization"] = "Bearer " + TOKEN


def submit(send):
    for attempt in range(8):
        response = send()
        if response.status_code == 429:
            time.sleep(5)
            continue
        if response.status_code != 202:
            raise RuntimeError(f"提交失败 {response.status_code}: {response.text}")
        task = response.json()
        print("已提交", task["id"], task["mode"], flush=True)
        return task["id"]
    raise RuntimeError("服务持续繁忙，请稍后再提交")


def wait_and_download(task_id, filename):
    deadline = time.monotonic() + 3000
    while time.monotonic() < deadline:
        response = session.get(BASE + "/v1/krea2/tasks/" + task_id, timeout=60)
        response.raise_for_status()
        task = response.json()
        if task["state"] == "failed":
            raise RuntimeError(f"任务失败: {task.get('error')}")
        if task["state"] == "done":
            path = task["image_url"]
            if path != "/v1/krea2/images/" + task_id:
                raise RuntimeError("服务返回了不符合预期的图片路径")
            image = session.get(BASE + path, timeout=120)
            image.raise_for_status()
            if "image/png" not in image.headers.get("Content-Type", ""):
                raise RuntimeError("下载结果不是 PNG")
            Path(filename).write_bytes(image.content)
            print("已保存", filename, task["dimensions"], flush=True)
            return Path(filename)
        time.sleep(3)
    raise TimeoutError("等待超时；任务可能仍在执行，可凭 id 再查询，不要盲目重复提交")


def generate(prompt, filename, seed=42, style="none"):
    payload = {
        "prompt": prompt, "seed": seed, "steps": 8,
        "width": 1024, "height": 1024, "style": style,
    }
    task_id = submit(lambda: session.post(
        BASE + "/v1/krea2/t2i", json=payload, timeout=120
    ))
    return wait_and_download(task_id, filename)


def edit(image_path, mode, prompt, filename, output_sizing="source_ratio"):
    image_path = Path(image_path)
    fields = {
        "prompt": prompt, "mode": mode, "seed": "42",
        "steps": "12" if mode == "legacy" else "8",
        "output_sizing": output_sizing,
    }
    if mode == "identity_v2":
        fields["ref_boost"] = "1"
    elif mode == "general_v2":
        fields["ref_boost"] = "4"

    def send():
        mime = mimetypes.guess_type(image_path.name)[0] or "application/octet-stream"
        with image_path.open("rb") as image:
            return session.post(
                BASE + "/v1/krea2/edit", data=fields,
                files={"image": (image_path.name, image, mime)}, timeout=120,
            )

    return wait_and_download(submit(send), filename)


original = generate(
    "A beautiful fictional adult East Asian woman, approximately 28 years old, "
    "long dark hair, wearing a blue sweater, neutral gray background, "
    "soft studio light, realistic portrait, chest-up composition.",
    "original.png",
)
edit(
    original, "legacy",
    "Keep the same adult woman and blue sweater. Place her in a sunlit library "
    "with bookshelves behind her.",
    "legacy_library.png",
)
edit(
    original, "identity_v2",
    "Keep the identity of the same adult woman. Change her sweater to green "
    "and place her in a bright modern office.",
    "identity_v2_office.png",
)
edit(
    original, "general_v2",
    "Change only the blue sweater to red. Keep the same person, face, pose "
    "and gray background.",
    "general_v2_red.png",
)
```

要编辑自己的图片，复用上述 `edit()` 函数，将第一个参数改为本机图片路径。需要最终图片回到原尺寸时，传 `output_sizing="source_exact"`。要生成墨水风格，调用 `generate("A tranquil mountain landscape with pine trees and mist", "darkbrush.png", seed=123, style="darkbrush")`。

### 4.1 两张厨房图片分别使用两个 V2 LoRA

本次实际使用的提示词只有：`生成图片不那么AI`。每张原图分别调用 `identity_v2` 和 `general_v2`，共四次请求、四张结果；两个 LoRA 不叠加，也不是一次请求上传两张图片。

| 参数 | Identity V2 | General V2 |
|---|---|---|
| `mode` | `identity_v2` | `general_v2` |
| `prompt` | `生成图片不那么AI` | `生成图片不那么AI` |
| `seed` | 42 | 42 |
| `steps` | 8 | 8 |
| `ref_boost` | 1 | 4 |
| `output_sizing` | `source_exact` | `source_exact` |
| `image` | 一张原图文件 | 同一张原图文件 |

最终结果保持原图像素尺寸，推理前仍会缩放到约 1.5×1024×1024 像素。此次目视变化较轻，不保证一句泛化指令就能显著消除 AI 感。

**直接调用示例：**保留第 4 节的 import、固定 URL/Token、session 和三个函数，将末尾从 `original = generate(...)` 开始的美女生成及编辑调用替换成下面代码。无需重新生成原图。

```python
source_folder = Path.home() / "Desktop" / "Krea2户外厨房V2编辑样例"
output_folder = source_folder / "接口调用输出"
output_folder.mkdir(exist_ok=True)

for index in (1, 2):
    source = source_folder / f"图{index}_原始附件.jpg"
    for mode in ("identity_v2", "general_v2"):
        edit(
            source,
            mode,
            "生成图片不那么AI",
            output_folder / f"图{index}_{mode}.png",
            output_sizing="source_exact",
        )
```

编辑其他图片时，将 `source` 改为自己的本机文件路径即可。上述循环每次都使用原图，不把前一种 LoRA 的输出作为后一种的输入。

**单张 General V2 的 curl 提交示例：**在图片所在目录运行；Identity V2 只需将 `mode` 改为 `identity_v2`、`ref_boost` 改为 `1`。

```bash
curl --request POST "https://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test/v1/krea2/edit" \
  --header "Authorization: Bearer MzcxOTRlN2I3YTMzNGQ3MGNjMWM3NDhkMDRhYjM0N2U1ZTJlYTlkYw==" \
  --form "image=@图1_原始附件.jpg" \
  --form-string "prompt=生成图片不那么AI" \
  --form-string "mode=general_v2" \
  --form-string "seed=42" \
  --form-string "steps=8" \
  --form-string "ref_boost=4" \
  --form-string "output_sizing=source_exact"
```

curl 返回 HTTP 202 和 `id`，不是图片。随后按第 3.3 节查询任务，`state=done` 后下载；Python 示例已包含完整流程。

本次四张成图的真实任务 ID（可按第 3.3 节直接查询、下载）：

| 原图 | 模式 | 任务 ID | 最终尺寸 |
|---|---|---|---|
| 图 1：日落泳池厨房 | `identity_v2` | `b9812840a9d6da2e5cd9e0410981398b` | 941×949 |
| 图 1：日落泳池厨房 | `general_v2` | `35c082ff595bba8b92753ef4ef42883e` | 941×949 |
| 图 2：夜间厨房 | `identity_v2` | `f266d14b7eb9092cd52696e9d349a6ad` | 808×1078 |
| 图 2：夜间厨房 | `general_v2` | `c2be3e9cac93e1728975ed9bef9b20a0` | 808×1078 |

## 5. 队列与错误处理

单执行槽，最多两个待处理任务；短时间同时提交也可能因待接收名额占满而返回 429。已接受的任务无需重复 POST，按 id 查询即可。

| HTTP / 状态 | 含义 | 调用方处理 |
|---|---|---|
| 202 | 已接受任务 | 保存 `id` 并查询 |
| 200 + `state=done` | 完成 | 下载 PNG |
| 200 + `state=failed` | 任务失败 | 读取 `error.code/message`，不要继续下载 |
| 401/403 | 无鉴权或 Token 错误 | 检查 Bearer 请求头 |
| 404 | id 不存在、结果未完成或文件不存在 | 先查任务状态 |
| 413 | 请求/图片超过字节上限 | 缩小图片或请求 |
| 415 | Content-Type 错误 | 文生图用 JSON，编辑用 multipart |
| 422 | 参数、图像无效，或含未知字段 | 修正参数，不要原样无限重试 |
| 429 | 待处理名额已满 | `Retry-After: 5`，5 秒后再提交 |
| 503 | 生成服务不可用、忙于非本接口任务等 | 稍后查看 `/v1/krea2/info` |

单任务生成超时上限 900 秒，不含排队。服务重启不会自动重新生成旧的未完成任务，相关任务会标记 `failed`；已完成图片保留。网络超时后先确认是否已得到任务 id，避免重复提交造成重复任务。

## 6. V2 权重许可

Identity Edit V2、General Edit V2 的作者模型卡要求：个人/非商业研究可免费使用；公司、商业、客户项目、广告或提供 API 等使用需要作者许可。本次部署没有提供已取得商业授权的证明，技术可调用不代表已经获得商业许可。请在公司或对外商用前确认授权。节点代码的 Apache 2.0 许可不替代权重许可。
