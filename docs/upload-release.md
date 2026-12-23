# 发布新版本

把打包好的安装包上传到 GitHub Releases。已安装的应用检查到新版本后会自动下载，下载完成后重启并完成更新。

## 第 1 步：修改版本号

在 `package.json` 里把 `version` 改成新版本号：

```json
"version": "1.0.3"
```

版本号必须比已发布的版本大，否则应用检测不到更新。

## 第 2 步：写更新日志

新建一个 Markdown 文件 `release-notes.md`。它的内容会显示在 GitHub 的 Release 页面，也会出现在应用的“关于”页里。

```markdown
## 新增

- 设置面板支持自定义强调色
- 新增应用内更新日志

## 修复

- 修复窄屏下侧边栏无法收起的问题

## 其他

- 移除开机自启和退出前询问功能
```

建议每个功能或修复单独占一行，以 `-` 开头，这样在应用里能逐条显示。标题（`## 新增` 这一行）在应用里不会显示，只起分组作用。

## 第 3 步：打包

```sh
npm run build
```

打包完成后，安装包在 `release/<版本号>/mac/` 目录下，例如 `release/1.0.3/mac/`：

```text
Autumn Electron-Mac-1.0.3-arm64-Installer.dmg          Apple 芯片安装包
Autumn Electron-Mac-1.0.3-arm64-Installer.dmg.blockmap
Autumn Electron-Mac-1.0.3-arm64-Installer.zip           Apple 芯片更新包
Autumn Electron-Mac-1.0.3-arm64-Installer.zip.blockmap
Autumn Electron-Mac-1.0.3-x64-Installer.dmg             Intel 芯片安装包
Autumn Electron-Mac-1.0.3-x64-Installer.dmg.blockmap
Autumn Electron-Mac-1.0.3-x64-Installer.zip             Intel 芯片更新包
Autumn Electron-Mac-1.0.3-x64-Installer.zip.blockmap
latest-mac.yml                                         更新清单
```

`zip` 和 `latest-mac.yml` 是应用自动更新时下载的文件，`.dmg` 供用户手动下载安装，这些文件都要上传。

## 第 4 步：上传

先设置 token，再执行上传命令：

```sh
read -s GITHUB_PERSONAL_ACCESS_TOKEN
export GITHUB_PERSONAL_ACCESS_TOKEN
bash docs/upload-release.sh 1.0.3 release-notes.md
```

第一行输入 token 时屏幕上不会显示，粘贴后按回车即可。用这种方式输入的 token 不会保存在命令历史里。

把 `1.0.3` 换成第 1 步设置的版本号，不要带 `v` 前缀。

脚本会创建名为 `v1.0.3` 的 Release，更新日志取自 `release-notes.md`，然后把上面 9 个文件依次上传。安装包比较大，上传需要几分钟。

上传中断后重新执行同一条命令即可，已经上传成功的文件会自动跳过。

### 获取 token

1. 打开 GitHub 的 **Settings → Developer settings → Personal access tokens → Fine-grained tokens**，点击 **Generate new token**。
2. 在 **Repository permissions** 里把 **Contents** 设为 **Read and write**。
3. 生成后复制 token，它只显示一次。

**不要把 token 写进任何文件、命令历史或日志。**

## 第 5 步：验证

1. 打开仓库的 Releases 页面，确认新版本已经发布，附件齐全。
2. 用旧版本的应用点击 **设置 → 关于 → 检查更新**，应该提示发现新版本并开始下载。
3. 下载完成后会出现系统通知：开启自动更新时 30 秒后自动重启；未开启自动更新时等待手动操作，设置页按钮会变成 **立即重启**（点击通知也会立即重启）。重启后版本号变成新版本。
4. 关闭自动更新时，发现新版本只会提醒，不会自动下载；需要在 **设置 → 关于** 点击 **下载更新** 手动下载。

## 常见问题

**提示 403，`Resource not accessible`**

token 权限不足。到 GitHub 的 token 设置页，把 **Contents** 权限改为 **Read and write**。

**提示 `already_exists`**

Release 或同名文件已经存在，脚本会跳过，不影响结果。

**应用提示已是最新版本**

- `package.json` 里的版本号不比已安装的版本大。
- 刚上传完立即检查可能失败，GitHub 需要几十秒同步，稍后重试。

**GitHub 上的文件名和本地不一样**

安装包文件名里有空格，上传时脚本会自动把空格换成连字符，例如 `Autumn-Electron-Mac-1.0.3-arm64-Installer.zip`。这是正常现象，不影响更新。

**只支持 macOS**

上传脚本目前只上传 macOS 安装包，自动更新也只在 macOS 上验证过。Windows 和 Linux 的安装包需要手动上传到同一个 Release。
