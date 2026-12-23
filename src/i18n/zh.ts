import {mqttMessages} from './demos/mqtt'
import {serialTcpMessages} from './demos/serialTcp'
import {sqliteMessages} from './demos/sqlite'
import {websocketMessages} from './demos/websocket'

const zh = {
  common: {
    cancel: '取消',
    requestFailed: '请求失败'
  },
  menu: {
    home: '首页',
    demos: '示例合集',
    serialTcp: '串口/TCP 通信',
    websocket: 'WebSocket Demo',
    mqtt: 'MQTT Demo',
    sqlite: 'SQLite Demo'
  },
  layout: {
    console: '设备控制台',
    settings: '设置',
    collapseNav: '收起导航',
    expandNav: '展开导航',
    switchNav: '切换导航',
    closeNav: '关闭导航',
    workspace: '工作台',
    messages: '消息',
    clearMessages: '清空',
    noMessages: '暂无消息'
  },
  notFound: {
    title: '页面不存在',
    message: '页面不存在或者已被移动',
    backHome: '返回首页'
  },
  home: {
    title: 'Electron + Vite + Vue',
    description: '基于 Electron + Vite + Vue 3 + Element Plus 的桌面应用模板，内置路由、设置中心、自动更新与设备通信示例。',
    testMessage: '发送测试消息',
    stats: {
      electron: 'Electron 版本',
      vue: 'Vue 版本',
      vite: 'Vite 版本',
      demos: '示例模块'
    },
    features: {
      routing: {title: '路由管理', description: 'vue-router 已集成，支持嵌套路由与权限元信息'},
      settings: {title: '设置中心', description: '语言、主题、强调色、字号与桌面通知集中配置'},
      updater: {title: '自动更新', description: '应用内检查更新、查看更新日志，下载完成后重启安装'},
      logging: {title: '日志记录', description: 'electron-log 统一封装，按日期写入文件'},
      device: {title: '设备通信', description: '串口、TCP、WebSocket、MQTT 调试示例'},
      storage: {title: '本地存储', description: 'better-sqlite3 数据读写演示'}
    }
  },
  settings: {
    title: '设置',
    tabs: {
      general: '常规',
      about: '关于'
    },
    appearance: '外观',
    language: '语言',
    theme: '主题',
    themeOptions: {
      system: '跟随系统',
      light: '浅色',
      dark: '暗黑'
    },
    accentColor: '强调色',
    accentColorLabel: '强调色 {color}',
    customAccent: '自定义强调色',
    fontSize: '文字大小',
    notification: '桌面通知',
    reset: '恢复默认设置',
    resetConfirmTitle: '恢复默认设置',
    resetConfirmMessage: '确定要将设置恢复为默认值吗？',
    resetConfirmButton: '恢复默认',
    resetSuccess: '已恢复默认设置',
    about: {
      version: '版本 v{version}',
      checkUpdate: '检查更新',
      downloadNow: '下载更新',
      restartNow: '立即重启',
      changelog: '更新日志',
      changelogLoading: '正在加载更新日志…',
      changelogEmpty: '暂无更新日志',
      autoUpdate: '自动更新',
      updateInterval: '检查更新间隔',
      intervals: {
        off: '关闭',
        m30: '30 分钟',
        h1: '1 小时',
        h6: '6 小时',
        h24: '24 小时'
      },
      officialUrl: '官方地址',
      status: {
        checking: '正在检查更新…',
        available: '发现新版本 v{version}，准备下载…',
        availableManual: '发现新版本 v{version}，点击“下载更新”开始下载',
        downloading: '正在下载新版本 v{version}（{percent}%）',
        downloaded: '新版本 v{version} 已下载完成，将在 {seconds} 秒后自动重启更新',
        downloadedManual: '新版本 v{version} 已下载完成，点击“立即重启”完成更新',
        restarting: '正在重启以完成更新…',
        upToDate: '已是最新版本',
        error: '更新失败：{message}'
      },
      messages: {
        upToDate: '已是最新版本',
        updateFound: '发现新版本 v{version}',
        checkFailed: '检查更新失败'
      },
      notification: {
        title: '发现新版本 v{version}',
        availableBody: '点击前往设置更新',
        body: '更新已下载完成，将在 {seconds} 秒后自动重启更新',
        bodyManual: '更新已下载完成，点击通知立即重启更新'
      },
      feedback: {
        title: '问题反馈',
        description: '描述你遇到的问题或建议，支持粘贴图片',
        submit: '提交反馈',
        dialogTitle: '意见反馈',
        placeholder: '请输入反馈内容，可描述复现步骤或期望结果',
        uploadTip: '支持粘贴截图或点击添加图片，最多 4 张',
        cancel: '取消'
      }
    }
  },
  demos: {
    mqtt: mqttMessages.zh,
    serialTcp: serialTcpMessages.zh,
    sqlite: sqliteMessages.zh,
    websocket: websocketMessages.zh
  }
} as const

export default zh
