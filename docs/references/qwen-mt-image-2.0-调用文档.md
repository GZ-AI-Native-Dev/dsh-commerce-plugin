# qwen-mt-image-2.0（千问-图像翻译）API 调用文档

> 更新时间：2026-11-19
> 本文基于实测验证（API Key 实际调用成功）+ 阿里云官方文档整理。
> 官方文档：https://help.aliyun.com/zh/model-studio/qwen-mt-image-api

---

## 1. 模型简介

`qwen-mt-image-2.0` 是阿里云百炼（Model Studio）的**图像翻译模型**：

- **功能**：翻译图片中的文字，并**保留原始排版**（位置、字号、颜色等）
- **输入**：一张图片（公网 URL）
- **输出**：翻译后的图片（与原图同尺寸，JPG 格式）
- **语种**：55 种语言任意组合互译，源语种支持 `auto` 自动检测
- **可用地域**：华北 2（北京）、新加坡
- **附加能力**：领域提示、敏感词过滤、术语干预、图像主体分割（跳过人物/商品/Logo 上的文字）

另有一个旧版模型 `qwen-mt-image`（11 种语言，仅北京地域，仅支持异步调用），不建议新项目使用。

---

## 2. 关键结论（实测验证）

| 事项 | 结论 |
|---|---|
| 端点域名 | ✅ `dashscope-intl.aliyuncs.com`（新加坡/国际站）验证可用 |
| 国内端点 | ❌ `dashscope.aliyuncs.com` 报 `invalid_api_key`，`sk-ws-` 国际站 Key 不要用国内端点 |
| OpenAI 兼容接口 | ❌ **不能**用 `/compatible-mode/v1/chat/completions` 调用，会报 `url error` |
| 模型列表 | ❌ 不出现在 `/compatible-mode/v1/models` 列表中（列表里只有 qwen-mt-lite/flash/plus 等文本翻译模型），**不要用模型列表判断可用性** |
| 正确调用方式 | ✅ DashScope 原生端点：`POST /api/v1/services/aigc/image2image/image-synthesis` |
| 同步调用 | ✅ `qwen-mt-image-2.0` 支持同步（直接返回图片 URL，无需轮询） |

---

## 3. 认证与端点

### 3.1 认证

使用百炼 API Key，放在请求头：

```
Authorization: Bearer $DASHSCOPE_API_KEY
```

`sk-ws-` 开头的 Key 是 workspace（业务空间）级 Key，绑定地域。**国际站 Key 只能调新加坡端点。**

建议将 Key 配置到环境变量：

```bash
export DASHSCOPE_API_KEY="sk-ws-xxxxxxxx"
```

### 3.2 端点

**经典 DashScope 域名（实测可用，推荐）：**

```
POST https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis    # 新加坡（国际站）
POST https://dashscope.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis        # 北京（国内，需国内 Key）
```

**新版 MaaS 域名（官方文档写法）：**

```
POST https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis
```

其中 `{WorkspaceId}` 为百炼业务空间 ID。经典域名不带空间前缀，实测同样可用。

---

## 4. 同步调用（qwen-mt-image-2.0 专用）

同步模式：请求等待处理完成，直接返回翻译后的图片 URL。**不设置 `X-DashScope-Async` 请求头即为同步模式。**

### 4.1 curl 示例（实测通过）

```bash
curl -X POST "https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis" \
  -H "Authorization: Bearer $DASHSCOPE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen-mt-image-2.0",
    "input": {
        "image_url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20250916/ordhsk/1.webp",
        "source_lang": "zh",
        "target_lang": "en"
    }
  }'
```

### 4.2 成功响应

```json
{
  "output": {
    "image_url": "http://dashscope-xxx.oss-ap-southeast-1.aliyuncs.com/xxx/xxx.jpg?Expires=1795137320&OSSAccessKeyId=xxx&Signature=xxx"
  },
  "usage": { "image_count": 1 },
  "request_id": "db01c329-2cc9-9b46-8f71-a35d761a8b0d"
}
```

- `output.image_url`：翻译后图片的临时 URL，**24 小时有效**，需及时下载保存
- `usage.image_count`：生成图片数量，固定为 1
- `request_id`：请求唯一标识，排查问题用

### 4.3 Python 示例（含下载保存）

```python
import os
import requests

DASHSCOPE_API_KEY = os.environ["DASHSCOPE_API_KEY"]

def translate_image(image_url: str, source_lang: str, target_lang: str,
                    save_path: str = "translated.jpg") -> str:
    """同步调用 qwen-mt-image-2.0 翻译图片中的文字，返回结果并下载保存。"""
    url = "https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis"
    headers = {
        "Authorization": f"Bearer {DASHSCOPE_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": "qwen-mt-image-2.0",
        "input": {
            "image_url": image_url,       # 公网可访问的图片 URL
            "source_lang": source_lang,   # 源语种，可用 "auto" 自动检测
            "target_lang": target_lang,   # 目标语种
        },
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=300)
    resp.raise_for_status()
    result = resp.json()

    if "code" in result:
        raise RuntimeError(f"调用失败: {result['code']} - {result['message']}")

    translated_url = result["output"]["image_url"]
    print(f"翻译完成，图像 URL: {translated_url}")

    # 下载保存（URL 24 小时失效，务必及时下载）
    img = requests.get(translated_url, timeout=300)
    img.raise_for_status()
    with open(save_path, "wb") as f:
        f.write(img.content)
    print(f"已保存到: {save_path}")
    return save_path

if __name__ == "__main__":
    translate_image(
        image_url="https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20250916/ordhsk/1.webp",
        source_lang="zh",
        target_lang="en",
        save_path="/tmp/translated.jpg",
    )
```

---

## 5. 异步调用

适用于旧版 `qwen-mt-image`（必须异步），或不想长时间阻塞 HTTP 连接的场景。

### 5.1 提交任务

与同步调用相同的 URL，**额外加请求头 `X-DashScope-Async: enable`**：

```bash
curl -X POST "https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis" \
  -H "Authorization: Bearer $DASHSCOPE_API_KEY" \
  -H "Content-Type: application/json" \
  -H "X-DashScope-Async: enable" \
  -d '{
    "model": "qwen-mt-image-2.0",
    "input": {
        "image_url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20250916/arpjoo/p1000391.webp",
        "source_lang": "en",
        "target_lang": "ja"
    }
  }'
```

响应（保存 `task_id`，24 小时内有效，**不要重复提交任务，轮询即可**）：

```json
{
  "output": { "task_id": "0385dc79-5ff8-4d82-bcb6-xxxxxx", "task_status": "PENDING" },
  "request_id": "4909100c-7b5a-9f92-bfe5-xxxxxx"
}
```

### 5.2 轮询结果

```bash
curl "https://dashscope-intl.aliyuncs.com/api/v1/tasks/{task_id}" \
  -H "Authorization: Bearer $DASHSCOPE_API_KEY"
```

`task_status` 取值：`PENDING` / `RUNNING` / `SUCCEEDED` / `FAILED`。成功后在 `output.image_url` 取结果；失败时 `output.code` / `output.message` 为错误信息。

### 5.3 Python 异步完整示例

```python
import os
import time
import requests

DASHSCOPE_API_KEY = os.environ["DASHSCOPE_API_KEY"]
BASE = "https://dashscope-intl.aliyuncs.com"

def translate_image_async(image_url: str, source_lang: str, target_lang: str,
                          poll_interval: float = 5.0, max_wait: float = 600.0):
    # 1. 提交任务
    resp = requests.post(
        f"{BASE}/api/v1/services/aigc/image2image/image-synthesis",
        headers={
            "Authorization": f"Bearer {DASHSCOPE_API_KEY}",
            "Content-Type": "application/json",
            "X-DashScope-Async": "enable",
        },
        json={
            "model": "qwen-mt-image-2.0",
            "input": {
                "image_url": image_url,
                "source_lang": source_lang,
                "target_lang": target_lang,
            },
        },
        timeout=60,
    )
    resp.raise_for_status()
    task_id = resp.json()["output"]["task_id"]
    print(f"任务已提交: {task_id}")

    # 2. 轮询
    waited = 0.0
    while waited < max_wait:
        time.sleep(poll_interval)
        waited += poll_interval
        r = requests.get(
            f"{BASE}/api/v1/tasks/{task_id}",
            headers={"Authorization": f"Bearer {DASHSCOPE_API_KEY}"},
            timeout=30,
        ).json()
        status = r["output"]["task_status"]
        print(f"[{waited:.0f}s] 状态: {status}")
        if status == "SUCCEEDED":
            return r["output"]["image_url"]
        if status == "FAILED":
            raise RuntimeError(f"任务失败: {r['output'].get('code')} - {r['output'].get('message')}")
    raise TimeoutError(f"等待超过 {max_wait}s")

if __name__ == "__main__":
    print(translate_image_async(
        "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20250916/ordhsk/1.webp",
        "zh", "en",
    ))
```

---

## 6. 请求参数详解

### 6.1 请求头

| 参数 | 必选 | 说明 |
|---|---|---|
| `Content-Type` | 是 | 固定 `application/json` |
| `Authorization` | 是 | `Bearer sk-xxxx` |
| `X-DashScope-Async` | 否 | 设为 `enable` 走异步；不设置即同步（仅 qwen-mt-image-2.0 支持同步） |

### 6.2 请求体

```json
{
    "model": "qwen-mt-image-2.0",
    "input": {
        "image_url": "https://example.com/photo.jpg",
        "source_lang": "zh",
        "target_lang": "en",
        "ext": {
            "domainHint": "This is an e-commerce product image.",
            "sensitives": ["机密", "内部"],
            "terms": [
                { "src": "应用程序接口", "tgt": "API" },
                { "src": "机器学习", "tgt": "ML" }
            ],
            "config": { "imageSegment": false }
        }
    }
}
```

| 字段 | 必选 | 说明 |
|---|---|---|
| `model` | 是 | `qwen-mt-image-2.0`（或旧版 `qwen-mt-image`） |
| `input.image_url` | 是 | 图片公网 URL（HTTP/HTTPS） |
| `input.source_lang` | 是 | 源语种：语种全称 / 语种编码 / `auto`（自动检测），大小写不敏感 |
| `input.target_lang` | 是 | 目标语种：语种全称 / 语种编码，大小写不敏感，须与源语种不同 |
| `input.ext.domainHint` | 否 | 领域提示，英文描述场景/译文风格，建议 ≤200 英文单词，仅支持英文 |
| `input.ext.sensitives` | 否 | 敏感词数组，翻译前过滤图中**完全匹配**的文本（大小写敏感） |
| `input.ext.terms` | 否 | 术语干预数组，`src` 语种须与 `source_lang` 一致，`tgt` 须与 `target_lang` 一致 |
| `input.ext.config.imageSegment` | 否 | `false`（默认）翻译图中所有文字；`true` 跳过图像主体（人物/商品/Logo）上的文字。旧参数名 `skipImgSegment` 仍兼容 |

### 6.3 图片限制

| 项目 | 限制 |
|---|---|
| 格式 | JPG、JPEG、PNG、BMP、PNM、PPM、TIFF、WEBP |
| 尺寸 | 宽和高均需在 **15–8192 像素** |
| 宽高比 | 1:10 ~ 10:1 |
| 大小 | ≤ 100 MB |
| URL | 公网可访问，**不能包含中文字符** |

本地图片需先获取公网 URL（可先上传到 OSS 等对象存储，或用百炼"上传文件获取临时 URL"功能）。

---

## 7. 支持的语种（qwen-mt-image-2.0，55 种）

| 语种 | 代码 | 语种 | 代码 | 语种 | 代码 |
|---|---|---|---|---|---|
| 简体中文 | zh | 繁体中文 | zh-tw | 英语 | en |
| 日语 | ja | 韩语 | ko | 德语 | de |
| 西班牙语 | es | 俄语 | ru | 法语 | fr |
| 葡语 | pt | 意大利语 | it | 越南语 | vi |
| 印尼语 | id | 马来语 | ms | 泰语 | th |
| 阿拉伯语 | ar | 荷兰语 | nl | 波兰语 | pl |
| 土耳其语 | tr | 乌克兰语 | uk | 希腊语 | el |
| 匈牙利语 | hu | 罗马尼亚语 | ro | 捷克语 | cs |
| 瑞典语 | sv | 丹麦语 | da | 芬兰语 | fi |
| 挪威语 | no | 印地语 | hi | 泰米尔语 | ta |
| 泰卢固语 | te | 尼泊尔语 | ne | 波斯语 | fa |
| 阿塞拜疆语 | az | 哈萨克语 | kk | 乌兹别克语 | uz |
| 蒙古语 | mn | 维吾尔语 | ug | 白俄罗斯语 | be |
| 保加利亚语 | bg | 塞尔维亚语 | sr | 克罗地亚语 | hr |
| 波斯尼亚语 | bs | 斯洛文尼亚语 | sl | 斯洛伐克语 | sk |
| 马其顿语 | mk | 拉脱维亚语 | lv | 立陶宛语 | lt |
| 爱尔兰语 | ga | 卢森堡语 | lb | 南非荷兰语 | af |
| 拉丁语 | la | 车臣语 | ce | 印古什语 | inh |
| 马里语 | chm | | | | |

55 种语言**任意组合互译**，无语种限制（旧版 qwen-mt-image 要求中/英至少一项）。

---

## 8. 计费与限流

| 项目 | 新加坡（国际站） | 北京（国内） |
|---|---|---|
| 价格 | $0.0006 / 张 | $0.000565 / 张 |
| 免费额度 | 新用户 **100 张** | 无 |
| 限流（任务下发） | **60 次/分钟** | 60 次/分钟 |
| 并发限制 | 同步接口无限制 / **异步接口同时处理中任务 ≤ 2** | 同左 |

> 限流说明（来自官方限流文档）：
> - 静态限流除按分钟级 RPM 外，还可能按**秒级 RPS（RPM/60 = 1 次/秒）**执行，短时间内的请求爆发即使未超分钟级上限也可能触发 429。
> - 异步调用时"同时处理中的任务数量"上限为 2，超出会被拒绝；提交后应轮询等完成再提交新任务。
> - 超出限流返回 429（Throttling），通常一分钟内自动恢复。

**计费规则：**
- 按成功生成的图像张数计费，失败/出错不产生费用
- ⚠️ 图片中**无可翻译文字**时，任务仍算成功并**正常计费**（返回 `No text detected for translation` 提示）
- 启用主体分割后，若非主体部分无文字，同样正常计费

批量翻译：每分钟最多提交 60 个任务（建议按 ~1 次/秒的节奏），异步模式下同时只跑 2 个任务。

---

## 9. 常见错误与排查

| 错误 | 原因 | 解决 |
|---|---|---|
| `invalid_api_key` / `Incorrect API key provided` | 用了错误地域的端点（如国际站 Key 调国内端点） | `sk-ws-` 国际站 Key 用 `dashscope-intl.aliyuncs.com` |
| `url error, please check url!` | 用 OpenAI 兼容接口（chat/completions）调用了本模型 | 改用 `/api/v1/services/aigc/image2image/image-synthesis` |
| `InvalidApiKey: No API-key provided.` | 请求头没带 `Authorization: Bearer ...` | 检查请求头 |
| 图中内容没被翻译 | 开启了主体分割 | `ext.config.imageSegment` 设为 `false` |
| 翻译后文字错位 | 复杂排版（多列、混合字号）为已知模型限制 | 把复杂图片切分为简单区域分别翻译 |
| 下载 URL 失效 | 结果 URL 仅 24 小时有效 | 及时下载；如需长期保存转存到自己的 OSS |
| 请求被限流（429） | 超出 60 次/分钟，或秒级爆发触发 RPS 限制，或异步并发 > 2 | 控制提交节奏（~1 次/秒）、异步模式下等待在途任务完成再提交 |

**本地图片怎么传？** 模型只接受公网 URL。方案：① 上传到阿里云 OSS 取公网 URL；② 使用百炼"上传文件获取临时 URL"接口。

---

## 10. 注意事项汇总

1. **端点选择**：`sk-ws-` 开头的国际站 Key → `dashscope-intl.aliyuncs.com`；国内 Key → `dashscope.aliyuncs.com`。两者不通用。
2. **不要用 OpenAI 兼容接口**，也不要用 `/v1/models` 列表判断该模型可用性（它不在列表里）。
3. **同步 vs 异步**：qwen-mt-image-2.0 两者都支持；同步不加任何额外请求头，异步加 `X-DashScope-Async: enable`。
4. **结果 URL 24 小时失效**，务必及时下载转存。
5. **限流 60 次/分钟**（任务下发接口，北京/新加坡相同），但静态限流可能按秒级 RPS（≈1 次/秒）执行；异步接口同时处理中任务 ≤ 2，批量处理需控制并发。
6. **空图也计费**：无可翻译文字时仍正常计费，调用前尽量确认图片含文字。
7. **API Key 安全**：不要写死在代码/文档里，用环境变量管理；Key 泄露后及时在百炼控制台轮换。
