; ============================================================================
; 资料管家 MediaHub —— electron-builder 自定义 NSIS 片段
;
; 由 electron/package.json 的 build.nsis.include 引入。
;
; ⚠ 本文件必须保存为 UTF-8 with BOM：makensis 靠 BOM 判定源码编码，否则中文注释
;   会被按 ANSI 码页解码，可能连带解析失败。（同仓库 MediaHub-Setup-merge.ps1
;   有相同的 BOM 约束。）改完请确认文件前 3 字节是 EF BB BF。
; ============================================================================

; ---------------------------------------------------------------------------
; 1) 运行中应用检测（替换 electron-builder 的默认实现）
;
; electron-builder 24.x 在 perMachine=false（per-user）时的默认 FIND_PROCESS 是：
;   nsExec::Exec `%SYSTEMROOT%\System32\cmd.exe /c tasklist /FI "IMAGENAME eq X"
;                  /FO csv | %SYSTEMROOT%\System32\find.exe "X"`
; 用 find.exe 的退出码判断"进程是否存在"。这条路有两个坑：
;   a) nsExec::Exec 不做环境变量展开（实测：把 %SYSTEMROOT% 原样交给 CreateProcess
;      会启动失败，nsExec 返回字符串 "error" 而不是数字）——返回值不是退出码时，
;      后续判断的语义就完全不可靠；
;   b) 镜像名含中文时，经 ANSI 转换后 tasklist 可能拒绝该过滤条件并把参数回显到
;      输出里，find 于是误命中 → 永远判定"应用正在运行"→ 安装被永久卡住：
;      GUI 弹「无法关闭」重试框、静默安装直接退出且什么都不装。
;
; 这里改用 nsProcess 插件（electron-builder 自己 per-all-users 分支用的同一套，
; Unicode 安全），直接按镜像名枚举进程，不再经过 cmd / tasklist / find。
; 约定：0 = 正在运行，非 0 = 未运行。
; ---------------------------------------------------------------------------
!macro customCheckAppRunning
  nsProcess::_FindProcess /NOUNLOAD "${APP_EXECUTABLE_FILENAME}"
  Pop $R0
  ${if} $R0 != 0
    Goto mhAppDone
  ${endIf}

  DetailPrint `Closing running "${PRODUCT_NAME}"...`
  nsExec::Exec `taskkill /f /im "${APP_EXECUTABLE_FILENAME}"`
  Sleep 800

  StrCpy $R1 0
  mhAppLoop:
    IntOp $R1 $R1 + 1
    nsProcess::_FindProcess /NOUNLOAD "${APP_EXECUTABLE_FILENAME}"
    Pop $R0
    ${if} $R0 != 0
      Goto mhAppDone
    ${endIf}
    ${if} $R1 > 3
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY mhAppRetry
      Quit
    ${endIf}
  mhAppRetry:
    nsExec::Exec `taskkill /f /im "${APP_EXECUTABLE_FILENAME}"`
    Sleep 1000
    Goto mhAppLoop
  mhAppDone:
!macroend

; ---------------------------------------------------------------------------
; 2) 清理失效的旧版本卸载记录
;
; 现象：安装时报 "Failed to uninstall old application files. ... : 2"
;       （2 = ERROR_FILE_NOT_FOUND；中文界面下也常以「资料管家 无法关闭」重试框出现，
;         因为 electron-builder 在这段复用了同一句通用文案）
; 原因：安装器从注册表读到上一个版本的 UninstallString，但那个
;       "Uninstall 资料管家.exe" 已经不存在（旧版是解包/手工安装，或清理时被删）。
;       它会反复尝试运行这个文件，失败若干次后报错退出，安装无法继续。
; 处理：在 .onInit 里先检查；卸载程序文件确实不在，就删掉这条失效记录，
;       后面的 uninstallOldVersion 就会直接跳过，不再卡死。
; ---------------------------------------------------------------------------
!macro customInit
  ReadRegStr $R0 SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" UninstallString
  StrCmp $R0 "" mhStaleDone
  StrCpy $R1 $R0 "" 1                  ; 去掉开头的引号
  StrCpy $R2 ""
  StrCpy $3 0
  mhStaleParse:
    StrCpy $4 $R1 1 $3
    StrCmp $4 "" mhStaleParsed
    StrCmp $4 '"' mhStaleParsed
    StrCpy $R2 "$R2$4"
    IntOp $3 $3 + 1
    Goto mhStaleParse
  mhStaleParsed:
  ${if} $R2 != ""
  ${andIfNot} ${FileExists} "$R2"
    DetailPrint `Removing stale uninstall entry: $R2`
    DeleteRegKey SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}"
  ${endIf}
  mhStaleDone:
!macroend

; ---------------------------------------------------------------------------
; 3) 兜底重建快捷方式
;
; 现象：装完之后桌面和开始菜单都没有「资料管家」图标，程序本身能跑。
;
; 原因：electron-builder 的"保持快捷方式"机制。每次安装都会在
;   HKCU\Software\<APP_GUID> 写 KeepShortcuts=true；
;   而 installSection 里 ${if} $keepShortcuts == "true" 时，addDesktopLink /
;   addStartMenuLink **只会重命名已存在的旧链接，不会重建**。旧链接一旦被删
;   （被上一版的卸载器删掉、被清理工具删掉、或用户自己删了），此后每次安装
;   都不会再出现 —— 桌面可以用官方开关 createDesktopShortcut:"always"
;   （即定义 RECREATE_DESKTOP_SHORTCUT）兜住，开始菜单没有对应开关。
;
; 处理：本宏在 addStartMenuLink / addDesktopLink 之后执行，缺哪个就补哪个。
; ---------------------------------------------------------------------------
!macro customInstall
  ${ifNot} ${FileExists} "$newDesktopLink"
    DetailPrint `Recreating desktop shortcut: $newDesktopLink`
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${endIf}

  ${ifNot} ${FileExists} "$newStartMenuLink"
    DetailPrint `Recreating start menu shortcut: $newStartMenuLink`
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${endIf}

  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend