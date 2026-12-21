# -*- coding: utf-8 -*-
"""
GLM AI 聊天机器人 - 后端
使用 Flask 代理智谱 GLM 接口，通过 SSE 流式返回（打字机效果）。
"""
import os
import json

import requests
from flask import Flask, request, Response, jsonify, send_from_directory, stream_with_context
from flask_cors import CORS

# 前端目录（backend 的上一级 / frontend）
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend")

app = Flask(__name__, static_folder=None)
CORS(app)

# ============ GLM（智谱）配置 ============
# 建议优先使用环境变量，避免密钥写死在代码里：
#   export GLM_API_KEY="你的key"
API_KEY = os.environ.get("GLM_API_KEY", "eb1afef46694430cba0f857a7c2d2e47.LrMk5D5l7mHYMdyk")
API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions"
# 模型代码区分大小写；若报模型不存在，请到智谱控制台核对准确代码（可能需写成小写如 glm-5.3-flash）
MODEL = "GLM-4.7-Flash"

SYSTEM_PROMPT = "你是一个友好、耐心、乐于助人的中文 AI 助手。"


@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)


@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    messages = data.get("messages") or []
    if not messages:
        return jsonify({"error": "messages 不能为空"}), 400

    # 校验消息结构，避免非法输入
    clean_messages = []
    for m in messages:
        role = m.get("role")
        content = m.get("content")
        if role in ("user", "assistant", "system") and isinstance(content, str):
            clean_messages.append({"role": role, "content": content})
    if not clean_messages:
        return jsonify({"error": "messages 格式不正确"}), 400

    payload = {
        "model": MODEL,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}] + clean_messages,
        "stream": True,
        "temperature": 0.7,
        "max_tokens": 2048,
    }
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
    }

    def generate():
        try:
            upstream = requests.post(
                API_URL, headers=headers, json=payload, stream=True, timeout=120
            )
            upstream.raise_for_status()
            for raw in upstream.iter_lines(decode_unicode=True):
                if not raw:
                    continue
                if raw.startswith("data:"):
                    raw = raw[5:].strip()
                if raw == "[DONE]":
                    break
                # 把模型返回的 JSON 片段透传给前端
                yield f"data: {raw}\n\n"
        except requests.HTTPError as exc:
            detail = ""
            try:
                detail = exc.response.text
            except Exception:
                pass
            yield f"data: {json.dumps({'error': f'模型接口错误: {exc}', 'detail': detail}, ensure_ascii=False)}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'error': str(exc)}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return Response(stream_with_context(generate()), mimetype="text/event-stream")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
