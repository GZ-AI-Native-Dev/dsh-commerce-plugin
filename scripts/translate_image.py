#!/usr/bin/env python3
"""
本地图片翻译工具 — 使用阿里云百炼 qwen-mt-image-2.0 模型

流程：
  1. 通过百炼"上传文件获取临时 URL"接口，把本地图片传到临时 OSS（oss:// 前缀，48 小时有效）
  2. 用临时 URL 调用 qwen-mt-image-2.0 同步翻译接口
  3. 下载翻译结果保存到本地

用法：
  python3 translate_image.py <本地图片路径> [目标语种，默认 en] [源语种，默认 auto]

环境变量：
  DASHSCOPE_API_KEY  — 百炼国际站 API Key（.env 文件已配置）

注意：
  - 上传文件与模型绑定，上传时 model 必须是 qwen-mt-image-2.0
  - 限流：任务下发 60 次/分钟（可能按 ~1 次/秒执行），异步并发 ≤ 2，批量翻译请控制节奏
  - 上传的文件名不能含中文（URL 限制），脚本会自动重命名为 ASCII 文件名
"""

import os
import sys
import uuid
from pathlib import Path

import requests

BASE_URL = "https://dashscope-intl.aliyuncs.com"  # 国际站（新加坡）端点
MODEL = "qwen-mt-image-2.0"


def get_upload_policy(api_key: str, model: str) -> dict:
    """步骤 1：获取文件上传凭证（限流 100QPS/账号/模型）"""
    resp = requests.get(
        f"{BASE_URL}/api/v1/uploads",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        params={"action": "getPolicy", "model": model},
        timeout=30,
    )
    if resp.status_code != 200:
        raise RuntimeError(f"获取上传凭证失败: {resp.text}")
    return resp.json()["data"]


def upload_file_to_oss(policy_data: dict, file_path: str) -> str:
    """步骤 2：上传文件到临时 OSS，返回 oss:// 临时 URL（48 小时有效）"""
    file_path = Path(file_path)
    # 文件名不能含中文/空格（URL 限制），统一重命名为 ASCII
    suffix = file_path.suffix.lower() or ".png"
    ascii_name = f"upload-{uuid.uuid4().hex[:12]}{suffix}"
    key = f"{policy_data['upload_dir']}/{ascii_name}"

    with open(file_path, "rb") as f:
        files = {
            "OSSAccessKeyId": (None, policy_data["oss_access_key_id"]),
            "Signature": (None, policy_data["signature"]),
            "policy": (None, policy_data["policy"]),
            "x-oss-object-acl": (None, policy_data["x_oss_object_acl"]),
            "x-oss-forbid-overwrite": (None, policy_data["x_oss_forbid_overwrite"]),
            "key": (None, key),
            "success_action_status": (None, "200"),
            "file": (ascii_name, f),
        }
        resp = requests.post(policy_data["upload_host"], files=files, timeout=300)
    if resp.status_code != 200:
        raise RuntimeError(f"上传失败: {resp.text}")
    return f"oss://{key}"


def translate_image(api_key: str, image_url: str, source_lang: str, target_lang: str) -> dict:
    """步骤 3：调用 qwen-mt-image-2.0 同步翻译"""
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    # oss:// 临时 URL 必须加此请求头，否则报 "only HTTP and HTTPS URLs are supported"
    if image_url.startswith("oss://"):
        headers["X-DashScope-OssResourceResolve"] = "enable"

    resp = requests.post(
        f"{BASE_URL}/api/v1/services/aigc/image2image/image-synthesis",
        headers=headers,
        json={
            "model": MODEL,
            "input": {
                "image_url": image_url,
                "source_lang": source_lang,
                "target_lang": target_lang,
            },
        },
        timeout=600,
    )
    result = resp.json()
    if "code" in result:
        raise RuntimeError(f"翻译失败: {result.get('code')} - {result.get('message')}")
    return result


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    file_path = sys.argv[1]
    target_lang = sys.argv[2] if len(sys.argv) > 2 else "en"
    source_lang = sys.argv[3] if len(sys.argv) > 3 else "auto"

    api_key = os.environ.get("DASHSCOPE_API_KEY")
    if not api_key:
        print("错误: 未设置 DASHSCOPE_API_KEY 环境变量")
        sys.exit(1)
    if not Path(file_path).is_file():
        print(f"错误: 文件不存在 {file_path}")
        sys.exit(1)

    print(f"[1/3] 获取上传凭证 (model={MODEL}) ...")
    policy = get_upload_policy(api_key, MODEL)

    print(f"[2/3] 上传图片 {file_path} ...")
    oss_url = upload_file_to_oss(policy, file_path)
    print(f"      临时 URL: {oss_url}")

    print(f"[3/3] 调用翻译 {source_lang} -> {target_lang} ...")
    result = translate_image(api_key, oss_url, source_lang, target_lang)

    image_url = result["output"]["image_url"]
    print(f"      翻译完成: {image_url}")

    # 下载结果（URL 24 小时失效）
    out_path = str(Path(file_path).with_name(Path(file_path).stem + f"_translated_{target_lang}.jpg"))
    img = requests.get(image_url, timeout=300)
    img.raise_for_status()
    with open(out_path, "wb") as f:
        f.write(img.content)
    print(f"已保存: {out_path}")


if __name__ == "__main__":
    main()
