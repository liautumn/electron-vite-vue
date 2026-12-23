import {mqttMessages} from './demos/mqtt'
import {serialTcpMessages} from './demos/serialTcp'
import {sqliteMessages} from './demos/sqlite'
import {websocketMessages} from './demos/websocket'

const en = {
  common: {
    cancel: 'Cancel',
    requestFailed: 'Request failed'
  },
  menu: {
    home: 'Home',
    demos: 'Examples',
    serialTcp: 'Serial/TCP',
    websocket: 'WebSocket Demo',
    mqtt: 'MQTT Demo',
    sqlite: 'SQLite Demo'
  },
  layout: {
    console: 'Device Console',
    settings: 'Settings',
    collapseNav: 'Collapse',
    expandNav: 'Expand',
    switchNav: 'Toggle navigation',
    closeNav: 'Close navigation',
    workspace: 'Workspace',
    messages: 'Messages',
    clearMessages: 'Clear',
    noMessages: 'No messages'
  },
  notFound: {
    title: 'Page Not Found',
    message: 'The page does not exist or has been moved',
    backHome: 'Back to Home'
  },
  home: {
    title: 'Electron + Vite + Vue',
    description: 'A ready-to-use Electron + Vite + Vue 3 + Element Plus desktop template with routing, a settings center, auto update, and device communication demos.',
    testMessage: 'Send Test Message',
    stats: {
      electron: 'Electron Version',
      vue: 'Vue Version',
      vite: 'Vite Version',
      demos: 'Demo Modules'
    },
    features: {
      routing: {title: 'Routing', description: 'vue-router integrated, with nested routes and permission metadata'},
      settings: {title: 'Settings Center', description: 'Language, theme, accent color, font size, and desktop notifications in one place'},
      updater: {title: 'Auto Update', description: 'Check for updates in-app, view release notes, and restart to install after download'},
      logging: {title: 'Logging', description: 'Unified electron-log wrapper writing daily log files'},
      device: {title: 'Device Communication', description: 'Serial port, TCP, WebSocket, and MQTT demos'},
      storage: {title: 'Local Storage', description: 'better-sqlite3 data read/write demo'}
    }
  },
  settings: {
    title: 'Settings',
    tabs: {
      general: 'General',
      about: 'About'
    },
    appearance: 'Appearance',
    language: 'Language',
    theme: 'Theme',
    themeOptions: {
      system: 'System',
      light: 'Light',
      dark: 'Dark'
    },
    accentColor: 'Accent Color',
    accentColorLabel: 'Accent color {color}',
    customAccent: 'Custom accent color',
    fontSize: 'Font Size',
    notification: 'Desktop Notifications',
    reset: 'Restore Defaults',
    resetConfirmTitle: 'Restore Defaults',
    resetConfirmMessage: 'Are you sure you want to restore all settings to their defaults?',
    resetConfirmButton: 'Restore',
    resetSuccess: 'Settings restored to defaults',
    about: {
      version: 'Version v{version}',
      checkUpdate: 'Check for Updates',
      downloadNow: 'Download Update',
      restartNow: 'Restart Now',
      changelog: 'Release Notes',
      changelogLoading: 'Loading release notes…',
      changelogEmpty: 'No release notes yet',
      autoUpdate: 'Auto Update',
      updateInterval: 'Update Check Interval',
      intervals: {
        off: 'Off',
        m30: '30 minutes',
        h1: '1 hour',
        h6: '6 hours',
        h24: '24 hours'
      },
      officialUrl: 'Official Website',
      status: {
        checking: 'Checking for updates…',
        available: 'New version v{version} found, preparing download…',
        availableManual: 'New version v{version} found. Click “Download Update” to start',
        downloading: 'Downloading v{version} ({percent}%)',
        downloaded: 'v{version} downloaded. Restarting to update in {seconds}s',
        downloadedManual: 'v{version} downloaded. Click “Restart Now” to finish updating',
        restarting: 'Restarting to finish updating…',
        upToDate: 'You are up to date',
        error: 'Update failed: {message}'
      },
      messages: {
        upToDate: 'You are up to date',
        updateFound: 'New version v{version} found',
        checkFailed: 'Failed to check for updates'
      },
      notification: {
        title: 'New version v{version} available',
        availableBody: 'Click to open Settings and update',
        body: 'Update downloaded. Restarting to update in {seconds}s',
        bodyManual: 'Update downloaded. Click the notification to restart now'
      },
      feedback: {
        title: 'Feedback',
        description: 'Describe the issue or suggestion you have; images can be pasted',
        submit: 'Submit Feedback',
        dialogTitle: 'Feedback',
        placeholder: 'Describe the issue, including steps to reproduce or expected result',
        uploadTip: 'Paste a screenshot or click to add images, up to 4',
        cancel: 'Cancel'
      }
    }
  },
  demos: {
    mqtt: mqttMessages.en,
    serialTcp: serialTcpMessages.en,
    sqlite: sqliteMessages.en,
    websocket: websocketMessages.en
  }
} as const

export default en
