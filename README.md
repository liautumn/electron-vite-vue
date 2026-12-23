# Electron Vite Vue3 案例

这是一个基于 `Electron`、`Vue 3`、`Vite` 和 `Element Plus` 的桌面应用项目，用于验证和调试本地设备通信、协议解析、数据库读写和常见桌面端能力。

项目当前保留了示例性质的页面和接口，适合继续扩展为设备调试工具、产线工具或本地运维工具。

## 功能模块

- `串口/TCP` 通讯示例：验证基础收发能力。
- `WebSocket` 示例：地址拼接、连接、手动/定时发送、消息记录和 JSON 解码。
- `MQTT` 示例：连接、订阅、取消订阅、发布和消息查看。
- `SQLite` 示例：基于 `better-sqlite3` 的本地数据增删改查。
- 基础应用能力：路由菜单、权限过滤、主题切换、国际化、日志记录。

## 技术栈

- 桌面端：`Electron`
- 前端：`Vue 3`、`Vite`、`TypeScript`
- 界面组件：`Element Plus`
- 状态管理：`Pinia`、`pinia-plugin-persistedstate`
- 路由、国际化、请求：`vue-router`、`vue-i18n`、`axios`
- 本地数据库：`better-sqlite3`
- 串口通信：`serialport`
- 消息通信：`mqtt`
- 打包工具：`electron-builder`

## 运行环境

建议使用较新的 `Node.js` 和 `npm`。项目包含 `better-sqlite3`、`serialport` 这类原生模块，如果预编译包不可用，系统需要具备原生模块编译环境。

常见环境要求：

- macOS：安装 `Xcode Command Line Tools`
- Windows：安装 `Visual Studio Build Tools`
- Linux：安装 `python3`、`make`、`g++` 等编译工具

## 快速开始

```sh
npm install
npm run rebuild:native
npm run dev
```

`npm run rebuild:native` 会按当前 `Electron` 版本重新编译原生模块。项目使用了 `better-sqlite3` 和 `serialport`，建议在首次安装依赖、升级 `Electron`、切换平台或遇到原生模块加载错误后执行一次。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发环境 |
| `npm run typecheck` | 执行类型检查 |
| `npm run rebuild:native` | 按 `Electron` 版本重建原生依赖 |
| `npm run build` | 构建并打包正式安装包 |
| `npm run build:test` | 使用测试模式构建并打包 |

## 环境变量

渲染进程的接口地址由 `VITE_API_BASE` 控制（见 `src/utils/request.ts`），按模式从对应文件读取：

| 模式 | 文件 | 当前值 |
| --- | --- | --- |
| 开发（`npm run dev`） | `.env.development` | `http://localhost:8080/api` |
| 正式（`npm run build`） | `.env.production` | `https://api.example.com/api` |
| 测试（`npm run build:test`） | `.env.test` | `https://test.example.com/api` |

开发服务固定监听 `0.0.0.0:5173`。

## Main 和 Renderer 通信流程

```text
Renderer (Vue)                                Main (Electron)

通知，无返回值
ipcRenderer.send("xxx")      ───────────────►  ipcMain.on("xxx")
                                               
                                               ipcMain.on("xxx")        → 监听
                                               ipcMain.once("xxx")      → 监听一次
                                               ipcMain.off("xxx")       → 移除监听
                                               ipcMain.removeAllListeners("xxx") → 移除全部监听
                                               

调用方法，需要返回值
ipcRenderer.invoke("xxx")    ───────────────►  ipcMain.handle("xxx")
                             ◄───────────────  return result
                                               
                                               ipcMain.handle("xxx") → 注册
                                               ipcMain.removeHandler("xxx") → 移除 

Main 主动推送，无需返回值
ipcRenderer.on("xxx")        ◄───────────────  webContents.send("xxx")

ipcRenderer.on("xxx")        → 监听
ipcRenderer.once("xxx")      → 监听一次
ipcRenderer.off("xxx")       → 移除监听
ipcRenderer.removeAllListeners("xxx") → 移除全部监听
```

## 目录结构

```text
.
├── electron
│   ├── main                 主进程代码
│   │   ├── mod              主进程能力模块
│   │   └── utils            主进程工具
│   └── preload              预加载脚本，向渲染进程暴露安全接口
│       └── mod              API 实现及对应的参数、返回值和事件类型
├── src
│   ├── api                  渲染进程接口封装
│   ├── directives           自定义指令（权限过滤）
│   ├── models               业务实体和类型
│   ├── i18n                 国际化文案与配置
│   ├── menu                 侧边菜单配置
│   ├── router               路由配置和权限守卫
│   ├── stores               Pinia 状态
│   ├── styles               全局样式
│   ├── types                渲染进程内部通用类型
│   ├── utils                渲染进程工具（请求封装、日志）
│   └── views                页面
├── public                   静态资源和应用图标
├── electron-builder.json5   打包配置
├── vite.config.ts           Vite 和 Electron 构建配置
└── package.json             项目脚本和依赖
```

## 架构说明

应用分为三层：

- 主进程：负责系统能力和原生能力，例如串口、`TCP`、`MQTT`、`SQLite` 和日志。
- 预加载脚本：通过 `contextBridge` 暴露受控 API（串口、TCP、MQTT、SQLite 等）和通用 `ipcRenderer` 封装，渲染进程不直接访问 `Node.js`。
- 渲染进程：负责页面、状态管理、设备操作界面和协议交互。

`src/vite-env.d.ts` 使用 `typeof import(...)` 从 preload 导出的 API 对象推导 `Window` 类型。参数、返回值和事件的数据类型与对应的 preload 模块放在一起，各进程通过 `import type` 复用；各能力模块的 IPC 方法显式声明返回类型（通用 `ipcRenderer.invoke` 透传除外）。

当前主窗口启用了 `contextIsolation`，并关闭了渲染进程的 `nodeIntegration`。如果继续产品化，建议保持这个方向，把系统能力继续收敛在主进程。

## 数据和日志

所有环境下，日志和 SQLite 数据库均写入当前操作系统的 Electron
`userData` 目录：

- 日志：`userData/logs`
- SQLite：`userData/database/app.sqlite3`

SQLite 使用 `WAL` 模式，运行过程中可能出现 `app.sqlite3-wal` 和 `app.sqlite3-shm` 文件，这是正常现象。

## 原生依赖说明

项目依赖 `better-sqlite3` 和 `serialport`，它们都包含原生模块。原生模块必须和 `Electron` 的运行时 ABI 匹配。

如果看到类似下面的错误：

```text
was compiled against a different Node.js version
NODE_MODULE_VERSION ...
```

执行：

```sh
npm run rebuild:native
```

原因是普通 `npm install` 可能按本机 `Node.js` 编译，而应用实际运行在 `Electron` 内置的 `Node.js` 环境中。两者 ABI 不一致时，就会加载失败。

## 打包

正式打包：

```sh
npm run build
```

测试模式打包：

```sh
npm run build:test
```

打包产物输出到：

```text
release/${version}/${os}
```

按版本和目标系统分别存放，例如：

```text
release/1.0.0/mac/
release/1.0.0/win/
release/1.0.0/linux/
```

同一系统下 `x64` 和 `arm64` 的安装包在同一个目录中，文件名以 `-x64` / `-arm64` 区分。

当前配置支持：

- macOS：`dmg`、`zip`（x64、arm64）
- Windows：`nsis`、`portable`（x64、arm64）
- Linux：`AppImage`、`deb`、`rpm`（x64、arm64）

因为项目包含原生依赖，打包前建议先执行：

```sh
npm run rebuild:native
```

发布新版本见 [docs/upload-release.md](docs/upload-release.md)。
## 常见问题

### 启动时报原生模块版本不匹配

执行：

```sh
npm run rebuild:native
```

如果仍然失败，可以删除 `node_modules` 后重新安装依赖，再执行重建命令。

### 串口列表为空

先确认系统能识别设备，再检查权限、驱动和连接线。部分系统需要给当前用户串口访问权限。

### SQLite 目录下出现额外文件

`app.sqlite3-wal` 和 `app.sqlite3-shm` 是 `WAL` 模式产生的辅助文件，应用运行时出现是正常的。

## 开发注意事项

- 渲染进程不要直接引入 `Node.js` 模块，需要通过预加载脚本暴露接口。
- 新增系统能力时，优先放到 `electron/main/mod` 和 `electron/preload/mod`。
- 新增跨进程数据类型时，放到对应的 `electron/preload/mod` 模块，并通过 `import type` 引用；API 方法类型从实现推导。
- 当前 `sqlite.execute` 属于示例级通用接口。如果要做正式业务，建议改成主进程领域接口，避免渲染进程传任意 SQL。
- 当前应用在主进程里配置了远程调试端口。发布正式版本前，建议只在开发环境开启。

## 图标一键生成
```bash
# 全局安装
npm install -g electron-icon-builder

# 使用
electron-icon-builder --input=public/logo.png --output=public
```

## 来源

项目基于 `electron-vite-vue` 模板继续扩展。
