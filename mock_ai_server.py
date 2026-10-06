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
        try:
            body = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            body = {}
        msgs = body.get("messages", [])
        last = msgs[-1]["content"] if msgs else ""
        if self.path.rstrip("/").endswith("chat/completions"):
            # agent 测试：按关键词返回不同的工具调用指令
            if "工具执行结果" not in last:
                if "航拍" in last:
                    tool, args = "search_files", {"q": "", "type": "video",
                                                  "since_days": 1, "min_size_mb": 50}
                elif "统计" in last:
                    tool, args = "file_stats", {}
                elif "最大" in last:
                    tool, args = "largest_files", {"limit": 5}
                elif "目录" in last:
                    tool, args = "list_dirs", {"path": "F:\\"}
                else:
                    tool, args = "search_files", {"q": "png"}
                self._send({"choices": [{"message": {"role": "assistant",
                            "content": json.dumps({"tool": tool, "args": args}, ensure_ascii=False)}}]})
            else:
                self._send({"choices": [{"message": {"role": "assistant",
                            "content": "根据查询结果，相关素材我已经定位好了（mock 演示回复）。"}}]})
        elif self.path.rstrip("/").endswith("/api/chat"):
            self._send({"message": {"role": "assistant", "content":
                '{"category": "素材视频", "note": "Ollama 识别的素材"}'}})
        else:
            self._send({"error": "not found"}, 404)

    def log_message(self, *a):
        pass


HTTPServer(("127.0.0.1", 18777), H).serve_forever()
