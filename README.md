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
| 分类浏览 | 收藏区：主页/所有项目/照片/视频/**其他格式**（非主流格式折叠）；侧栏**筛选板块**：来源/格式/大小/日期四条件 AND 联动计数（选「视频」后各下拉即时变为视频分布） |
| 来源分层 | 自动把文件分成**我的素材**（资料库 / 相机 / 手机 / 备份）与**应用数据**（微信 / QQ / 游戏 / 安装包 / 缓存），另有「待定」；**默认隐藏应用数据**，侧栏「来源」可切换、也能一键看全部。手动标记优先（收录白名单：顶部「⋯ 标记」） |
| 垃圾雷达 | 零模型费用的规则评分（0-100，**逐条给出原因**：聊天软件缓存命名 / 缩略图残留 / 图标资源 / 重复下载副本 / 应用数据目录 / 极小图片…）。卡片右上角 🗑（高置信 ≥55）或 ❓（疑似 ≥30），鼠标悬停看原因；**有拍摄信息的、资料库内的、加过白名单的一律不判**。侧栏「发现问题」一键进入，可全选清理（进回收站，超过 200 项会二次确认） |
| 导入归类 | 主页**拖入池**：文件直接拖进来 → 询问"这批内容是什么"（或点 AI 识别）→ 自动选盘、建目录、按月分组、生成 `_资料清单.json` |
| AI 模型 | 支持 **OpenAI 兼容 / Ollama / 自定义协议**，**一键获取模型列表**（服务端代理免跨域），AI 根据文件名自动填分类和备注 |
| AI 助手对话 | 右侧**固定对话栏**：直接跟模型说"找最大的 10 个视频""把重复图删掉"；AI 可执行搜索 / 资源管理器定位 / 移动 / 回收站删除，**筛选与定位会同步展示在主界面**；支持模型快速切换、思考深度（关/开/深）、上下文用量实时显示 |
| 对话复制 / 导出 | 每条提问和回答右上角都有「复制」按钮（鼠标悬停出现）；对话栏右上角 📄 把整段记录**导出为 Markdown**，含每次工具调用的参数与结果 |
| 快速多选 | 工具栏**全选**一键选中当前视图的**全部**匹配项（不只是当前页）、**反选**；另有 Shift 连选、Ctrl 点选、空白处拖动框选、Esc 取消选择；删除前会报数量让你确认 |
| 重复文件清理 | 大小分组 + 头/中/尾内容指纹比对；每组选保留一份，支持一键智能清理，删除进回收站 |
| 实时监听 | watchdog 监听所有盘，新文件约 3 秒自动入索引、删除自动移出 |
| 预览 | 双击 Quick Look 大图，H.264 视频在线播放；HEVC 等编码提供「用系统播放器打开」 |
| 移动整理 | Ctrl+C / X / V、拖拽到文件夹即移动（跨盘可用）、重命名（F2）、删除进回收站 |
| 其他 | 搜索、排序（默认修改时间）、网格/列表视图、框选多选、在资源管理器中显示、**主页媒体构成图（柱状/饼状切换）** |

## 下载使用（Windows）

发布包在 [Gitee Releases](https://gitee.com/tang-changxu/media-manager/releases/latest)。
Gitee 单个附件上限 100MB，所以安装程序被切成两个分卷：

| 附件 | 说明 |
| --- | --- |
| `MediaHub-Setup-<版本>.part1.rar` | 分卷 1 |
| `MediaHub-Setup-<版本>.part2.rar` | 分卷 2 |

> ⚠️ 这两个 `*.partN.rar` **不是真正的 RAR 压缩包**，而是项目自定义的 `MHPART` 分卷格式。
> 用 WinRAR / 7-Zip 打不开是正常的 —— 必须用下面的脚本合并还原。

### 方式 A：一键安装（推荐）

在仓库页点 **「克隆/下载」→ 下载 ZIP**（或 `git clone`），解压到任意目录，然后**双击 `安装资料管家.bat`**：

| 步骤 | 脚本自动做什么 |
| --- | --- |
| 1 | 查 Gitee 最新 Release，下载 `part1` / `part2` 分卷（同目录已有则跳过下载） |
| 2 | 按 `MHPART` 格式合并还原出 `资料管家-Setup-<版本>.exe` |
| 3 | 校验文件大小与 SHA256，并检查 PE 头 |
| 4 | 启动安装程序 |

> ⚠️ 请**整包下载**（ZIP 或 clone），别在网页上逐个右键另存 `raw` 单文件：
> raw 下载会丢掉 `.bat` / `.ps1` 依赖的 CRLF 换行，批处理会被 cmd 拆碎报错。
> `.gitattributes` 已经保证 ZIP / clone 拿到的是正确换行。

> 只依赖 Windows 自带的 PowerShell 5.1，不需要装 Python。

也可以手动合并：

```powershell
# 用本地已经下好的两个分卷
powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 `
    -Parts .\MediaHub-Setup-1.3.4.part1.rar,.\MediaHub-Setup-1.3.4.part2.rar

# 指定安装目录（安装器支持 /D 覆盖默认的 %LOCALAPPDATA%\Programs）
powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 -InstallDir "D:\资料管家"

# 只合并、不运行安装器
powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 -NoRun
```

装了 Python 也可以用等价脚本 `MediaHub-Setup-merge.py`（纯标准库）：`python MediaHub-Setup-merge.py --help`

### 方式 B：源码运行

见下面「从源码运行 / 打包」，双击 `启动资料管家.bat` 即可。

### 使用

双击 `资料管家.exe` —— **独立桌面窗口**（Edge WebView2 渲染，不依赖浏览器），
首次启动要求选择主盘/次盘。关闭窗口即退出应用；重复双击会自动附加到已开窗口。
网页模式仍保留：`set MEDIAHUB_WEB=1`。

> 校验用：v1.3.4 合并后安装程序为 `158,430,028` 字节，
> SHA256 = `336C6B43F35755378A443B90240A64971F56929C22546AB9BA729AC0C05D4A8C`。

> 视频缩略图依赖 ffmpeg：安装包已内置；源码运行请将 `ffmpeg.exe`/`ffprobe.exe` 放入 `bin/`
> （下载地址：<https://registry.npmmirror.com/-/binary/ffmpeg-static/b6.0/ffmpeg-win32-x64>）。

## 从源码运行 / 打包

```bash
pip install -r requirements.txt        # 需要 Python 3.10+（watchdog 已包含在依赖里）
python app.py                          # 静态资源在 static/
```

双击 `启动资料管家.bat` 效果相同：它会自动寻找 `py` / `python`，缺依赖时自动 `pip install`，
找不到 Python 会给出明确提示（而不是静默失败）。

```bash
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
├── app.py                   # 后端（Flask：扫描/监听/导入/AI/重复分析/文件操作）
├── static/                  # 前端（原生 HTML/CSS/JS，无构建）+ icon.png 应用图标
├── bin/                     # app.ico 与 ffmpeg/ffprobe（可执行文件不入库，见下载地址）
├── electron/                # 桌面外壳（Electron），发布版安装程序由它打包
├── docs/screenshots/        # 快照
├── mock_ai_server.py        # 本地 mock 模型服务
├── requirements.txt
├── 安装资料管家.bat          # 一键安装：下载分卷 - 合并 - 校验 - 运行安装程序
├── MediaHub-Setup-merge.ps1 # 分卷合并脚本（PowerShell，零依赖，推荐）
├── MediaHub-Setup-merge.py  # 分卷合并脚本（Python 等价版）
├── 资料管家.lnk              # 开发机上的源码运行快捷方式（换机器需自行指向本地路径）
└── 启动资料管家.bat          # 源码运行入口
```

## 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| `*.part1.rar` 用 WinRAR / 7-Zip 打不开 | 它不是 RAR，是自定义 `MHPART` 分卷。用 `安装资料管家.bat` 或 `MediaHub-Setup-merge.ps1` 合并 |
| 提示「不是 MHPART 分卷」 | 分卷没下完，或下到的不是分卷。重新下载，注意别被浏览器改名 |
| 合并后提示「缺少 MZ 头」 | 分卷不完整或来自不同版本。删掉两个分卷重下 |
| 双击安装程序没反应 / 被杀软拦截 | 安装程序未做代码签名。在拦截弹窗里选允许；仍不行可临时关闭拦截后重试 |
| 实在跑不起来安装程序 | 可跳过安装直接用：`7z x 资料管家-Setup-<版本>.exe -o资料管家`，然后运行 `资料管家\资料管家.exe` |
| 想装到其它盘 | `安装资料管家.bat -InstallDir "D:\资料管家"`，或给安装程序加参数 `/D=D:\资料管家` |
| 端口 8765 被占用 | 启动前 `set MEDIAHUB_PORT=8888` |
| 想换数据存放位置 | 启动前 `set MEDIAHUB_DATA=D:\MediaHub数据` |
| 导出的对话记录在哪 | 依次尝试「文档\资料管家导出」→「桌面\资料管家导出」→「资料库\资料管家导出」→ `%APPDATA%\MediaHub\exports`，取第一个写得进去的；可用 `set MEDIAHUB_EXPORT_DIR=D:\某处` 直接指定 |
| 有些文件在列表里看不到了 | 默认隐藏「应用数据」（微信/游戏/缓存）。侧栏「来源」切到「全部」即可看到；想永远收回来，就在那里点「⋯ 标记」把目录标成「我的素材」 |
| 垃圾雷达会不会误删 | 判定全部来自路径/文件名规则，角标悬停会逐条说明原因；删除是进回收站，且超过 200 项要二次确认。拿不准就「⋯ 标记 → 这个目录永不判垃圾」 |

## 隐私与安全

- 完全本地运行，不上传任何文件；AI 识别仅在你配置了模型服务后，把**文件名清单**发给你自己指定的接口
- 用户数据（索引 / 缩略图 / 设置 / 标签）与程序目录分离，更新或重装都不会丢：
  - 安装版：`%APPDATA%\MediaHub\`
  - 源码运行：项目下的 `.cache/`
  - 可用环境变量 `MEDIAHUB_DATA` 指定其它位置
- AI 的 API Key 以明文保存在该目录的 `settings.json` 里，别把这个目录分享给别人

## 已知边界（后续可迭代）

- 索引在内存 + JSON，百万级文件建议换 SQLite
- 日期取文件创建时间，未读照片 EXIF 拍摄时间
- 重复判定用"大小 + 三段指纹"，极端情况可能误报，删除前可逐组核对
- 拖入导入走浏览器上传，GB 级视频接收需要等待进度条
- 垃圾评分目前只用路径/文件名规则（读 EXIF 拍摄信息、感知哈希相似度是下一步），所以「下载目录里的普通图」只会判为疑似，不会直接判高置信
- AI 助手的电脑操作靠文本协议驱动（模型需按约定回一个 JSON / DSML 工具调用），换成不擅长遵循格式的小模型时可能不触发工具
- 「全选」单次最多取 20000 项（超出会提示先用侧栏筛选缩小范围），避免一次删除请求过大

## 许可证

本项目采用 [MIT License](LICENSE) 开源——可自由使用、修改、商用，保留版权声明即可。
