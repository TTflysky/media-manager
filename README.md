# 资料管家 MediaHub

macOS Finder 风格的本地图片 / 视频资料管理器。自动扫描所有磁盘，把散落各处的图片视频
统一归类，支持拖入导入 + AI 智能归类、重复文件清理、目录实时监听、Quick Look 预览、
复制/剪切/拖拽移动整理。

![主页](docs/screenshots/01-主页.png)

## 快照预览

| 主页（拖入池 / 筛选联动 / 媒体构成图） | 视频分类（真实缩略图 + 播放角标） |
| --- | --- |
| ![主页](docs/screenshots/01-主页.png) | ![视频](docs/screenshots/02-视频分类.png) |

| AI 助手对话（路径可点、Markdown 渲染、工具执行） | 导入向导（自动选盘 + 日期命名） |
| --- | --- |
| ![AI对话](docs/screenshots/03-AI助手对话.png) | ![导入向导](docs/screenshots/04-导入向导.png) |

| AI 模型配置（一键获取模型列表） |
| --- |
| ![AI配置](docs/screenshots/05-AI模型配置.png) |

## 功能

| 分类 | 说明 |
| --- | --- |
| 首次启动向导 | 选择**主盘**（默认导入）与**次盘**（主盘空间不足自动接手），资料库名、是否按月分组 |
| 自动扫盘 | 启动自动扫全部盘（跳过系统目录与 junction 循环）；索引有缓存，二次启动秒开 |
| 分类浏览 | 收藏区：主页/所有项目/照片/视频/**其他格式**（非主流格式折叠）；侧栏**筛选板块**：格式/大小/日期三条件 AND 联动计数（选「视频」后各下拉即时变为视频分布） |
| 导入归类 | 主页**拖入池**：文件直接拖进来 → 询问"这批内容是什么"（或点 AI 识别）→ 自动选盘、建目录、按月分组、生成 `_资料清单.json` |
| AI 模型 | 支持 **OpenAI 兼容 / Ollama / 自定义协议**，**一键获取模型列表**（服务端代理免跨域），AI 根据文件名自动填分类和备注 |
| AI 助手对话 | 右侧**固定对话栏**：直接跟模型说"找最大的 10 个视频""把重复图删掉"；支持模型快速切换、思考深度（关/开/深）、**权限模式**（只读 / 完全访问——开启后 AI 可执行搜索 / 资源管理器定位 / 移动 / 回收站删除）；**AI 的筛选与定位会同步展示在主界面**，上下文用量实时显示 |
| 重复文件清理 | 大小分组 + 头/中/尾内容指纹比对；每组选保留一份，支持一键智能清理，删除进回收站 |
| 实时监听 | watchdog 监听所有盘，新文件约 3 秒自动入索引、删除自动移出 |
| 预览 | 双击 Quick Look 大图，H.264 视频在线播放；HEVC 等编码提供「用系统播放器打开」 |
| 移动整理 | Ctrl+C / X / V、拖拽到文件夹即移动（跨盘可用）、重命名（F2）、删除进回收站 |
| 其他 | 搜索、排序（默认修改时间）、网格/列表视图、框选多选、在资源管理器中显示、**主页媒体构成图（柱状/饼状切换）** |

## 下载使用（Windows）

1. 下载发布附件 `MediaHub-v1.2.0-win64.zip`（或按下面"从源码打包"自建），解压到任意目录；
2. 双击 `MediaHub.exe` —— **独立桌面窗口**（Edge WebView2 渲染，不再依赖浏览器），
   浏览器自动打开 <http://127.0.0.1:8765>（网页模式仍保留：`set MEDIAHUB_WEB=1`）；
3. 首次启动选择主盘/次盘即可开始使用。关闭窗口即退出应用；重复双击会自动附加到已开窗口。

> 视频缩略图依赖 ffmpeg：压缩包已内置；源码运行请将 `ffmpeg.exe`/`ffprobe.exe` 放入 `bin/`
> （下载地址：<https://registry.npmmirror.com/-/binary/ffmpeg-static/b6.0/ffmpeg-win32-x64>）。

## 从源码运行 / 打包

```bash
pip install -r requirements.txt watchdog
# 运行（需 Python 3.10+，静态资源在 static/）
python app.py

# 打包成独立应用（PyInstaller）
pip install pyinstaller
python -m PyInstaller --noconfirm --clean --name MediaHub --onedir --windowed ^
    --icon "bin/app.ico" --add-data "static;static" app.py
# 产物在 dist/MediaHub/，把 ffmpeg/ffprobe 放进 dist/MediaHub/bin/ 即为完整安装包
```

## 接入 AI 模型

侧栏 **工具 → AI 模型**，三步完成：

1. 选协议：**OpenAI 兼容**（DeepSeek/智谱/通义/one-api 等，地址如 `https://api.deepseek.com`）、
   **Ollama 本地**（`http://127.0.0.1:11434`）或 **自定义协议**（自填模型列表/对话请求路径）；
2. 点 **一键获取模型列表**，从列表选模型；
3. 保存后，导入向导出现 **"AI 识别"** 按钮：模型根据文件名自动填分类和备注。

没有真实服务时可运行 `python mock_ai_server.py`（地址填 `http://127.0.0.1:18777`）体验全流程。

## 目录结构

```
media-manager/
├── app.py               # 后端（Flask：扫描/监听/导入/AI/重复分析/文件操作）
├── static/              # 前端（原生 HTML/CSS/JS，无构建）+ icon.png 应用图标
├── bin/                 # app.ico 与 ffmpeg/ffprobe（可执行文件不入库，见下载地址）
├── docs/screenshots/    # 快照
├── mock_ai_server.py    # 本地 mock 模型服务
├── requirements.txt
├── 资料管家.lnk          # Windows 启动快捷方式（可选）
└── 启动资料管家.bat      # 源码运行入口
```

## 隐私与安全

- 完全本地运行，不上传任何文件；AI 识别仅在你配置了模型服务后，把**文件名清单**发给你自己指定的接口
- AI 的 API Key 明文保存在本机 `.cache/settings.json`（已加入 .gitignore）

## 已知边界（后续可迭代）

- 索引在内存 + JSON，百万级文件建议换 SQLite
- 日期取文件创建时间，未读照片 EXIF 拍摄时间
- 重复判定用"大小 + 三段指纹"，极端情况可能误报，删除前可逐组核对
- 拖入导入走浏览器上传，GB 级视频接收需要等待进度条

## 许可证

本项目采用 [MIT License](LICENSE) 开源——可自由使用、修改、商用，保留版权声明即可。
