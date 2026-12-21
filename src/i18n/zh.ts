const zh = {
  home: {
    title: 'Electron + Vite + Vue',
    description: '开箱即用的 Electron + Vite + Vue 3 桌面应用模板，内置路由、国际化、主题切换与设备通信示例。',
    stats: {
      electron: 'Electron 版本',
      vue: 'Vue 版本',
      vite: 'Vite 版本',
      demos: '示例模块'
    },
    features: {
      routing: {title: '路由管理', description: 'vue-router 已集成，支持嵌套路由与权限元信息'},
      i18n: {title: '国际化', description: 'vue-i18n 驱动，中英文实时切换'},
      theme: {title: '主题切换', description: '跟随系统 / 浅色 / 暗黑三种模式'},
      logging: {title: '日志记录', description: 'electron-log 统一封装，按日期写入文件'},
      device: {title: '设备通信', description: '串口、TCP、WebSocket、MQTT 调试示例'},
      storage: {title: '本地存储', description: 'better-sqlite3 数据读写演示'}
    }
  }
} as const

export default zh
