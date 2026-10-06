# -*- coding: utf-8 -*-
"""本地 mock 模型服务：模拟 OpenAI 兼容 / Ollama 两种协议，用于验证接入。"""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer


class H(BaseHTTPRequestHandler):
    def _send(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.rstrip("/").endswith("/v1/models"):
            self._send({"data": [{"id": "mock-gpt-4o"}, {"id": "mock-qwen-max"}, {"id": "mock-glm-5"}]})
        elif self.path.rstrip("/").endswith("/api/tags"):
            self._send({"models": [{"name": "mock-llama3"}, {"name": "mock-qwen2"}]})
        else:
            self._send({"error": "not found"}, 404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        self.rfile.read(n)
        if self.path.rstrip("/").endswith("chat/completions"):
            self._send({"choices": [{"message": {"role": "assistant", "content":
                '```json\n{"category": "产品图", "note": "AI 根据文件名判断：产品拍摄图"}\n```'}}]})
        elif self.path.rstrip("/").endswith("/api/chat"):
            self._send({"message": {"role": "assistant", "content":
                '{"category": "素材视频", "note": "Ollama 识别的素材"}'}})
        else:
            self._send({"error": "not found"}, 404)

    def log_message(self, *a):
        pass


HTTPServer(("127.0.0.1", 18777), H).serve_forever()
