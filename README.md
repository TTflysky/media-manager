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
| 预览兜底 | Quick Look 遇到浏览器解不了的编码（HEVC/H.265 10-bit 大疆原片）时，**自动用自带 ffmpeg 转 720p H.264 预览**（前 20 秒、缓存复用、带进度条），不必再切系统播放器 |
| 启动同步 | **增量补扫**：索引和「目录指纹」（目录 → mtime）一起落盘，重启时只比一下、**没变过的目录整棵跳过**（实测本机 3.4 万项重启同步 0.2 秒；早先是每次启动全盘走一遍约 5 秒）。首次运行或目录真变了才扫；运行期间由 watchdog 实时索引 |
| 分类浏览 | 收藏区：主页/所有项目/照片/视频/**其他格式**（非主流格式折叠）；侧栏**筛选板块**：来源/格式/大小/日期四条件 AND 联动计数（选「视频」后各下拉即时变为视频分布） |
| 来源分层 | 自动把文件分成**我的素材**（资料库 / 相机 / 手机 / 备份）与**应用数据**（微信 / QQ / 游戏 / 安装包 / 缓存），另有「待定」；**默认隐藏应用数据**，侧栏「来源」可切换、也能一键看全部。手动标记优先（收录白名单：顶部「⋯ 标记」） |
| 垃圾雷达 | 零模型费用的规则评分（0-100，**逐条给出原因**：聊天软件缓存命名 / 缩略图残留 / 图标资源 / 重复下载副本 / 应用数据目录 / 极小图片…）。卡片右上角 🗑（高置信 ≥55）或 ❓（疑似 ≥30），鼠标悬停看原因；**有拍摄信息的、资料库内的、加过白名单的一律不判**。侧栏「发现问题」一键进入，可全选清理（进回收站，超过 200 项会二次确认） |
| 拍摄信息 | Quick Look 右侧直接显示**拍摄时间 / 设备 / 镜头 / GPS 定位**（读 EXIF，不用等扫描）。侧栏「特征扫描」可后台补全全库的拍摄信息与**感知哈希**（aHash + dHash，128 位；零费用、增量、随时可停、下次接着跑） |
| 找相似 | Quick Look 点「找相似」，直接把这个相似组当成浏览列表（←/→ 对比、就地删多余的）。能抓出「同一张图存了好几个尺寸 / 裁切版」，比只按字节判重的「重复文件」更进一步 |
| 智能相册 | 把当前整套条件（来源分层 / 来源标签 / 垃圾分 / 格式 / 大小 / 日期 / 搜索 / 排序）**存成侧栏常驻相册**，例如「微信垃圾 = 来源微信 + 垃圾雷达」；点一下整套切回来，也能删。只是视图，**不动任何文件** |
| 操作撤销 | 移动 / 重命名 / 复制都记进操作日志（含 AI 代做的移动），顶部出现「↶ 撤销」一键退回：移动与重命名搬回原位、复制把副本送进回收站。**删除不进日志** —— 它走系统回收站 |
| 热更新体验 | 点「检查更新」后弹出**下载面板**：真进度条 + 已下/总量 + 速度 + 第几份分卷，并显示**保存路径**（可点开所在文件夹）；可随时**取消**，失败会显示原因并支持**重试**（已下完的分卷不重下）；下载完成后再由你点「立即安装」，不会偷偷重启 |
| 导入归类 | 主页**拖入池**：文件直接拖进来 → 询问"这批内容是什么"（或点 AI 识别）→ 自动选盘、建目录、按月分组、生成 `_资料清单.json` |
| AI 模型 | 支持 **OpenAI 兼容 / Ollama / 自定义协议**，**一键获取模型列表**（服务端代理免跨域），AI 根据文件名自动填分类和备注 |
| AI 助手对话 | 右侧**固定对话栏**：直接跟模型说"找最大的 10 个视频""把重复图删掉"；AI 可执行搜索 / 资源管理器定位 / 移动 / 回收站删除，**筛选与定位会同步展示在主界面**；支持模型快速切换、思考深度（关/开/深）、上下文用量实时显示 |
| 对话复制 / 导出 | 每条提问和回答右上角都有「复制」按钮（鼠标悬停出现）；对话栏右上角 📄 把整段记录**导出为 Markdown**，含每次工具调用的参数与结果 |
| 快速多选 | 工具栏**全选**一键选中当前视图的**全部**匹配项（不只是当前页）、**反选**；另有 Shift 连选、Ctrl 点选、空白处拖动框选、Esc 取消选择；删除前会报数量让你确认 |
| 重复文件清理 | 大小分组 + 头/中/尾内容指纹比对；每组选保留一份，支持一键智能清理，删除进回收站 |
| 实时监听 | watchdog 监听所有盘，新文件约 3 秒自动入索引、删除自动移出 |
| 预览 | 双击 Quick Look 大图，H.264 视频在线播放；HEVC 等编码提供「用系统播放器打开」 |
| 移动整理 | Ctrl+C / X / V、**把文件拖出窗口**（系统级拖放：拖到资源管理器 / 其它程序 / 浏览器上传区）、拖拽到文件夹即移动（跨盘可用）、重命名（F2）、删除进回收站 |
| 其他 | 搜索、排序（默认修改时间）、网格/列表视图、框选多选、在资源管理器中显示、**主页媒体构成图（柱状/饼状切换）** |

## 更新记录

### v1.3.9 · 2026-10-08 —— HEVC / H.265 原片也能在应用里预览了

**问题**：大疆原片基本都是 **HEVC/H.265 10-bit**（`yuv420p10le`）4K，单个十几 GB。Chromium 解不了这个编码 —— 实测报 `DECODER_ERROR_NOT_SUPPORTED ... kUnsupportedConfig`，于是 Quick Look 里只能看到「用系统播放器打开」。就算解得动，硬播 16GB 原片也没法流畅拖动。

**做法**：解不了码时，让后端**用自带的 ffmpeg 转一小段 720p H.264** 来预览，生成一次后缓存复用。

| | 表现 |
| --- | --- |
| 打开 HEVC 原片 | 自动开始生成预览，面板显示进度条（实测 10.6 秒素材 **5.2 秒**出片） |
| 生成完 | 就地播放 720p H.264（默认**前 20 秒**，足够看清是哪条素材） |
| 再看同一条 | 直接走缓存，秒开 |
| 缓存位置 | `%%APPDATA%%\MediaHub\proxies\`，上限 2GB，超出自动删最旧 |
| 真失败时 | 仍然保留「用系统播放器打开」的出口 |

新接口：`GET/POST /api/proxy`（生成/查询，带进度）、`GET /api/proxy/file?key=…`（只认自己生成的 key，杜绝路径穿越）。

> 实测证据（CDP 真播）：原片 → `code=4 DECODER_ERROR_NOT_SUPPORTED`；代理 → `h264 406x720 yuv420p`、`played=true`、`t` 持续增长。

### v1.3.8 · 2026-10-08 —— 重启不再全盘重扫 + 可以把文件拖出窗口

**① 重启不再重扫全盘（根治）**

以前每次启动都是"载入索引后紧接着又无条件全盘走一遍"。现在索引旁边多存一份
**「目录指纹」**（每个目录的 mtime）—— 目录的 mtime 只在它的直接子项增删改名时变化，
所以启动时比一下就能**把没变过的目录整棵剪掉**。

| | 早先 | 现在 |
| --- | --- | --- |
| 每次启动 | 全盘走一遍（本机 3.4 万项 ≈ 5 秒） | **增量补扫 0.2 秒**（实测一个目录都没走） |
| 首次运行 / 没有指纹 | — | 走一次全盘，顺便把指纹记下来 |
| 关机期间新增的文件 | 靠启动时那次全盘扫到 | 启动 5 秒后**后台补扫**，界面不等它 |
| 运行期间增删 | watchdog 实时 | watchdog 实时（不变） |

实现：`app.py` 的 `DIRMAP`（`%APPDATA%\MediaHub\dirmap.json`）+ `walk_tree(use_cache=True)`。
增量补扫没发现任何变化时，连 9.5MB 的索引都不重写。

**② 可以把文件从界面里拖出去了**

以前只能应用内部拖（拖到文件夹 = 移动），出不了窗口。现在拖动卡片发起的是
**系统级拖拽**（`webContents.startDrag`），可以直接拖到资源管理器、其它程序、
或浏览器的上传区（比如拖进对话窗口当附件）。拖回本窗口的文件夹仍按"移动"处理 ——
系统拖拽带真实文件路径，后端 `/api/transfer` 直接按路径移动。浏览器模式
（`MEDIAHUB_WEB=1`）下自动回退到原来的页面内拖拽。

> ⚠️ 系统级拖拽遵循 Windows 约定：拖到**同一个盘**里是移动（和资源管理器一致），
> 拖到其它盘或浏览器里是复制。

### v1.3.7 · 2026-10-08 —— 打包链路修复（Releases 上原来的 v1.3.7 安装包是坏的，已重建）

原来发布的 v1.3.7 安装包有一串问题（而且还漏带了 50MB 的 ffmpeg），
**现已全部修复并重建**。如果你手上的安装包只有 98 MB 左右，那个是坏的，请换掉。

| # | 现象 | 原因 | 修复 |
| --- | --- | --- | --- |
| 1 | 安装包只有 98 MB（正常 158 MB），**视频缩略图不可用** | 打包时 `electron/server-bin/bin/` 里没有 ffmpeg / ffprobe，而构建过程不报任何错 | `electron/scripts/check-server-bin.js`：打包前硬校验，缺文件直接中止 |
| 2 | **应用内永远提示「发现新版本」**；来源分层（微信 / QQ）、垃圾雷达等新功能整个缺失 | `server-bin/MediaHubServer.exe` 是上一版（1.3.4）构建的 —— electron-builder 只是把它整包拷进安装包，**不会替你重新编译 `app.py`** | `npm run build:server` 用当前 `app.py` 重新打包，并把 `app.py` 的 SHA256 写进构建戳；打包前比对，不同源就中止 |
| 3 | 安装时卡在**「资料管家 无法关闭」**重试框；静默安装退出码 0 却一个文件都不装 | 默认进程检测走 `cmd / tasklist / find`：`nsExec` 不展开环境变量，且**中文镜像名会让 `tasklist` 回显参数、`find` 误命中** → 永远判定「应用正在运行」 | `electron/build/installer.nsh` 改用 `nsProcess` 插件按镜像名查进程 |
| 4 | 安装时报 **`Failed to uninstall old application files. ... : 2`** | 注册表里上个版本的 `UninstallString` 指向的卸载程序已不存在（旧版是解包安装，没生成过卸载器），安装器反复重试后放弃 | 安装器启动时先检查，失效记录直接清掉 |
| 5 | 装完**桌面 / 开始菜单没有图标** | electron-builder 每次安装都写 `KeepShortcuts=true`，此后只会重命名已存在的旧链接、**绝不重建**；图标一旦被上一版卸载器或清理工具删掉，就再也不出现 | `createDesktopShortcut: "always"` + `installer.nsh` 的 `customInstall` 缺哪个补哪个 |
| 6 | 点侧栏**来源明细**（如「微信」）后，来源明细 / 发现问题 / 我的相册**所有条目一起高亮** | 侧栏事件委托对没有 `data-mode` 的行执行了 `navigate({ mode: undefined })`，而 `highlightSidebar()` 里 `undefined === undefined` 恒等，把这些行全判成 active | 委托导航前先判断有没有 `data-mode`；`highlightSidebar()` 改为按 `state.filters` 权威计算 |

> 对应提交：`36ce08f` / `d75801d` / `b3c0fb5` / `e6406f1` / `c498053`。
> 新的构建流程见下面「打包 Windows 安装包（Electron）」。

## 下载使用（Windows）

发布包在 [Gitee Releases](https://gitee.com/tang-changxu/media-manager/releases/latest)。
Gitee 单个附件上限 100MB，所以安装程序被切成若干分卷（**当前版本是 2 个，每个约 79 MB**）：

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
    -Parts .\MediaHub-Setup-1.3.8.part1.rar,.\MediaHub-Setup-1.3.8.part2.rar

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

> **校验用**（v1.3.8，当前版本）：合并后安装程序为 `158,476,829` 字节，
> SHA256 = `18FD06E10E0DF3B0BBC79CC137C401B26C4B4A3DDAB002D9CC7D48A7765EA619`。
> （合并脚本在没有 `-Sha256` 参数时也会打印实际值，可自行对照；两个分卷各 `79,239,697` 字节。）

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

### 打包 Windows 安装包（Electron）

发布版安装程序由 `electron/` 打包，**必须先把运行时放进 `electron/server-bin/`**：

```
electron/server-bin/
├── MediaHubServer.exe      # 后端（由 npm run build:server 从 app.py 生成）
└── bin/
    ├── ffmpeg.exe          # 视频缩略图依赖
    └── ffprobe.exe
```

> `server-bin/` 是 `.gitignore` 的（二进制不入库），完全靠本机摆放，而
> electron-builder 只是**整包拷进安装包、不会替你重新编译 app.py**。
> 这里踩过两次静默坑：
> 1. **漏掉 `bin/`** —— 安装包从 158 MB 掉到 98 MB、视频缩略图直接不可用；
> 2. **后端比 `app.py` 旧一版** —— 客户端装上去后 `APP_VERSION` 还是上一版，
>    应用内永远提示「发现新版本」，新版才有的功能（如 1.3.6 的来源分层、垃圾雷达）
>    整个缺失。**这两类问题构建过程都不报任何错。**
>
> 所以现在拆成两步，且第 2 步会硬校验：

```bash
cd electron
npm install
npm run build:server   # 用当前 app.py 重新 PyInstaller 打包后端 → server-bin/，
                       # 并把 app.py 的 SHA256 写进 server-bin/.build-stamp.json
npm run dist           # 校验 server-bin（存在性 + 与 app.py 同步）→ electron-builder
                       # → release/资料管家-Setup-<版本>.exe
```

> `npm run dist` 的自检不看时间戳、只比 `app.py` 的 SHA256，因此 `git pull` 之后
> 只要 `app.py` 变过就一定要求你重新 `build:server`，不会出现"看着是新的其实没重编"。

发布时把安装包切成 Release 分卷：

```powershell
# 默认每卷上限 90MB（Gitee 附件上限 100MB，留余量）
powershell -ExecutionPolicy Bypass -File MediaHub-Setup-split.ps1 `
    -File .\electron\release\资料管家-Setup-1.3.8.exe
```

切完会把 `资料管家-Setup-<版本>.partN.rar` 放在安装包同目录，并打印每个分卷的
大小与 SHA256、以及源文件的 SHA256（用于写 Release 说明里的校验值）。

`electron/build/installer.nsh` 是自定义 NSIS 片段（由 `build.nsis.include` 引入）：

- **运行中检测**改用 `nsProcess` 插件按镜像名枚举进程，不再走默认的
  `cmd / tasklist / find` —— 后者在中文镜像名下会误判成"应用正在运行"，
  导致安装永久卡在「无法关闭」重试框、静默安装直接退出且什么都不装；
- 启动时清理「卸载程序已不存在」的旧版本注册表残留，避免
  `Failed to uninstall old application files. ...: 2`（2 = 找不到文件）而装不上；
- **兜底重建快捷方式**：electron-builder 的"保持快捷方式"机制在
  `HKCU\Software\<APP_GUID>` 写了 `KeepShortcuts=true` 后，就只会重命名已存在的
  旧链接、不再重建 —— 图标一旦被上一版卸载器或清理工具删掉，之后每次安装都不会
  再出现。桌面用官方开关 `createDesktopShortcut: "always"` 兜住，开始菜单没有对应
  开关，所以由 `customInstall` 统一补齐。

> ⚠ `installer.nsh` 含中文注释，**必须保持 UTF-8 with BOM**：makensis 靠 BOM
> 判定源码编码，去掉 BOM 会按 ANSI 码页解码并可能连带解析失败
> （同 `MediaHub-Setup-merge.ps1` 的约束）。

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
├── MediaHub-Setup-split.ps1 # 分卷切割脚本（发布用，把安装包切成 MHPART 分卷）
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
| 特征扫描要跑多久、花不花钱 | 纯本地读取，**零费用**。全库 8.5 万张约 10~20 分钟，可随时停、下次接着跑；建议先点「试 500 张」看看效果 |
| 「找相似」说没特征 | 先让「特征扫描」覆盖到目标图片（默认只补没算过的），再点一次 |
| 撤销能撤几次 | 记最近 50 次操作，但只退「上一步」；退过的那一步不能重复退。删除请在系统回收站里还原 |
| 点升级后没反应 / 找不到安装包 | 新版会弹下载面板：能看到百分比、速度与保存位置（`%APPDATA%\MediaHub\update\`）。若卡住不动的老版本（≤1.3.6），可到 Gitee 发布页手动下载 part1/part2 合并安装 |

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
- 垃圾评分 = 路径/文件名规则 + **已扫到的拍摄信息**（有相机/手机机型的一律保护）；还没扫到的图只能按路径判定，所以「下载目录里的普通图」只会判为疑似
- 感知哈希用的是 aHash + dHash（128 位）而不是 DCT pHash —— 为了不引入 numpy 依赖。对「同图不同尺寸 / 轻微裁切 / 连拍」足够，对旋转或大幅调色后的同图不敏感
- 特征扫描目前只处理图片；视频的拍摄信息与相似度留到后面
- 撤销只覆盖「移动 / 重命名 / 复制」：删除走的是系统回收站，程序不提供还原入口
- AI 助手的电脑操作靠文本协议驱动（模型需按约定回一个 JSON / DSML 工具调用），换成不擅长遵循格式的小模型时可能不触发工具
- 「全选」单次最多取 20000 项（超出会提示先用侧栏筛选缩小范围），避免一次删除请求过大

## 许可证

本项目采用 [MIT License](LICENSE) 开源——可自由使用、修改、商用，保留版权声明即可。
