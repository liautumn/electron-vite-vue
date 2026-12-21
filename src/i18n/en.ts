const en = {
  home: {
    title: 'Electron + Vite + Vue',
    description: 'A ready-to-use Electron + Vite + Vue 3 desktop template with routing, i18n, theming, and device communication demos.',
    stats: {
      electron: 'Electron Version',
      vue: 'Vue Version',
      vite: 'Vite Version',
      demos: 'Demo Modules'
    },
    features: {
      routing: {title: 'Routing', description: 'vue-router integrated, with nested routes and permission metadata'},
      i18n: {title: 'Internationalization', description: 'Powered by vue-i18n, switch between Chinese and English instantly'},
      theme: {title: 'Theme Switching', description: 'System, light, and dark modes'},
      logging: {title: 'Logging', description: 'Unified electron-log wrapper writing daily log files'},
      device: {title: 'Device Communication', description: 'Serial port, TCP, WebSocket, and MQTT demos'},
      storage: {title: 'Local Storage', description: 'better-sqlite3 data read/write demo'}
    }
  }
} as const

export default en
