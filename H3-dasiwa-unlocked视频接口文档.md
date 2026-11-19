# MiniMax-H3 dasiwa-unlocked 视频接口文档

> 面向：跑素材的同事 · 权重：**repack INT8**（与 169 条女主播同一套）
> 导演节点全模式：**t2v / i2v / fl2v / l2v / ref2v** · LoRA：dasiwa Unlocked V2 + TaoMate-repack(3步)

---

## 一、地址与鉴权

```
BASE = http://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test
```

**每个请求必须带头**（否则 401）：
```
Authorization: NDM0MTY3ZjBjNGZkYjZkNmRmZjM3ZGU1YWFkMzQ5MDA4YzMyMWJkZg==
```

公网直调，无需 SSH/密钥。

---

## 二、模式一览

| mode | 输入 | 说明 |
|---|---|---|
| `t2v` | 纯文本 | 文生音视频 |
| `i2v` | 首帧图 + 文本 | 首帧驱动 |
| `fl2v` | 首帧 + 尾帧 + 文本 | 首尾帧插值（女主播同款） |
| `l2v` | 尾帧图 + 文本 | 尾帧驱动 |
| `ref2v` | 参考图 + 文本 | 参考图生视频 |

---

## 三、提交任务

`POST {BASE}/v1/generate`，`Content-Type: application/json`

```json
{
  "engine": "dasiwa",
  "mode": "fl2v",
  "prompt": "<官方格式提示词，见下>",
  "duration": 5,
  "resolution": "704x1280",
  "first_image": "<base64 或 NAS 绝对路径>",
  "last_image": "<fl2v 必填，base64 或 NAS 路径>",
  "seed": 8301
}
```

| 字段 | 必填 | 默认 | 说明 |
|---|---|---|---|
| engine | 否 | dasiwa | 固定 `dasiwa` |
| mode | 否 | t2v | 见上表 |
| prompt | 是 | - | 官方格式提示词 |
| duration | 否 | 5 | 秒 |
| resolution | 否 | 704x1280 | **32 的倍数** |
| first_image | i2v/fl2v/l2v/ref2v 必填 | - | base64(data-uri/裸) 或 NAS 路径 |
| last_image | fl2v 必填 | =first | 同上 |
| seed | 否 | 8301 | 复现用 |

返回：`{"task_id":"...","status":"pending","check":"/v1/status/<id>"}`

**速度**：3 步去噪，5~8 秒片段约 **2 分钟/条**（模型常驻显存，接单即跑）

---

## 四、查进度 / 下载

```
GET {BASE}/v1/status/{task_id}     # pending→loading→generating→done/error
GET {BASE}/v1/status               # 全部任务列表
GET {BASE}/v1/video/{task_id}      # 下载 mp4（done 后）
GET {BASE}/healthz                 # 健康检查
```

---

## 五、提示词写法

### fl2v / i2v（官方格式）

```text
How the reference pictures align with the target video — Picture 1 (from Shot 1) aligns with the 0.00-second mark of the target video; Picture 2 (from Shot 1) aligns with the 5.00-second mark of the target video.

integrated_multimodal_description: [Shot 1] Live-action, ... 固定机位 ... 人物外观/服装 ... 动作 ... Speaker 1 (S1) says: <d>[Chinese] 中文台词。</d> ... 尾帧回锚 ...

overall_soundscape: ... 环境音/台词声音 ...

non_diegetic_music: N/A
```

要点：
- 台词用 `<d>[Chinese] …</d>`，说话人 `(S1)`
- 机位固定八项禁令（no zoom/pan/tilt/dolly/tracking…）
- fl2v 尾帧回锚（回到 Picture 2 姿态），保证循环零接缝
- `5.00` 与 duration 一致

### t2v 简写（快速测试）

```text
A young East Asian woman on a black leather sofa, black backdrop, fixed camera, talks to lens. Speaker 1 (S1) says: <d>[Chinese] 大家好，欢迎来到直播间。</d>
```

---

## 六、curl 示例

```bash
BASE=http://5159002969495418.cn-hangzhou.pai-eas.aliyuncs.com/api/predict/coder390_test
AUTH="Authorization: NDM0MTY3ZjBjNGZkYjZkNmRmZjM3ZGU1YWFkMzQ5MDA4YzMyMWJkZg=="

# t2v
curl -s -X POST $BASE/v1/generate -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"engine":"dasiwa","mode":"t2v","prompt":"A woman waves. <d>[Chinese] 大家好。</d>","duration":5}'

# i2v（首帧用 NAS 路径）
curl -s -X POST $BASE/v1/generate -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"engine":"dasiwa","mode":"i2v","first_image":"/mnt/data/xxx/portrait.png","prompt":"...<d>[Chinese] 你好呀。</d>","duration":5}'

# fl2v（首+尾帧）
curl -s -X POST $BASE/v1/generate -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"engine":"dasiwa","mode":"fl2v","first_image":"/mnt/data/xxx/start.png","last_image":"/mnt/data/xxx/end.png","prompt":"...","duration":5}'

# 查进度 / 下载
curl -s -H "$AUTH" $BASE/v1/status/<task_id>
curl -s -H "$AUTH" -o out.mp4 $BASE/v1/video/<task_id>
```

---

## 七、约束

- 分辨率 **32 的倍数**，默认 704x1280
- **串行队列**：一次渲一条（先到先得），后续排队
- 模型常驻显存，不重载，出片快
- 服务重启后会重新加载模型（约 5 分钟），期间任务排队不丢

## 八、故障

| 症状 | 处理 |
|---|---|
| 401 | 没带 Authorization 头 |
| healthz dasiwa:false | 引擎还在加载，等几分钟 |
| error | 看 `/v1/status/{id}` 的 error 字段 |
