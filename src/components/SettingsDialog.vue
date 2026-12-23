<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {storeToRefs} from 'pinia'
import {ElMessage, ElMessageBox, type UploadUserFile} from 'element-plus'
import {
  Document,
  Download,
  InfoFilled,
  Link,
  Monitor,
  Moon,
  Plus,
  Promotion,
  Refresh,
  RefreshLeft,
  Setting,
  Sunny,
  SwitchButton,
} from '@element-plus/icons-vue'
import pkg from '../../package.json'
import type {AppLocale} from '../i18n'
import {useLocaleStore} from '../stores/locale'
import {useNotificationStore} from '../stores/notification'
import {accentColors, defaultAccent, defaultFontSize, useThemeStore, type ThemePreference} from '../stores/theme'
import {createLogger} from '../utils/logger'

const log = createLogger('settings-dialog')
const {t} = useI18n()

const visible = defineModel<boolean>({default: false})

const activeTab = ref('general')

const localeStore = useLocaleStore()
const {locale} = storeToRefs(localeStore)
const localeOptions: {label: string; value: AppLocale}[] = [
  {label: '简体中文', value: 'zh'},
  {label: 'English', value: 'en'},
]

const themeStore = useThemeStore()
const {preference, accentColor, fontSize} = storeToRefs(themeStore)
const themeOptions = computed<{label: string; value: ThemePreference}[]>(() => [
  {label: t('settings.themeOptions.system'), value: 'system'},
  {label: t('settings.themeOptions.light'), value: 'light'},
  {label: t('settings.themeOptions.dark'), value: 'dark'},
])

const handleTabSelect = (index: string) => {
  activeTab.value = index
}

watch(activeTab, tab => { log.info('Settings tab changed', {tab}) })

const notificationStore = useNotificationStore()
const {enabled: notifications} = storeToRefs(notificationStore)

const appVersion = pkg.version
const officialUrl = String(import.meta.env.VITE_OFFICIAL_URL ?? '').trim()

type UpdaterState = Awaited<ReturnType<typeof window.updater.getState>>
type UpdaterRelease = Awaited<ReturnType<typeof window.updater.getChangelog>>[number]
type UpdateInterval = Awaited<ReturnType<typeof window.updater.getSettings>>['updateInterval']

const updaterState = ref<UpdaterState | null>(null)
const changelog = ref<UpdaterRelease[]>([])
const changelogLoading = ref(false)
const changelogVisible = ref(false)
const autoUpdate = ref(true)
const updateInterval = ref<UpdateInterval>('6h')
const updateIntervalOptions = computed<{label: string; value: UpdateInterval}[]>(() => [
  {label: t('settings.about.intervals.off'), value: 'off'},
  {label: t('settings.about.intervals.m30'), value: '30m'},
  {label: t('settings.about.intervals.h1'), value: '1h'},
  {label: t('settings.about.intervals.h6'), value: '6h'},
  {label: t('settings.about.intervals.h24'), value: '24h'},
])

const platformLabel = computed(() => {
  const platform = updaterState.value?.platform
  if (platform === 'darwin') return 'macOS'
  if (platform === 'win32') return 'Windows'
  if (platform === 'linux') return 'Linux'
  return platform ?? ''
})

const now = ref(Date.now())
let countdownTimer: number | undefined
const stopCountdown = () => {
  if (countdownTimer !== undefined) {
    clearInterval(countdownTimer)
    countdownTimer = undefined
  }
}
const startCountdown = () => {
  stopCountdown()
  now.value = Date.now()
  countdownTimer = window.setInterval(() => { now.value = Date.now() }, 1000)
}
const remainingSeconds = computed(() => {
  const restartAt = updaterState.value?.restartAt
  if (!restartAt) return 0
  return Math.max(0, Math.ceil((restartAt - now.value) / 1000))
})

const statusText = computed(() => {
  const current = updaterState.value
  if (!current || current.phase === 'idle') return ''
  switch (current.phase) {
    case 'checking':
      return t('settings.about.status.checking')
    case 'available':
      return autoUpdate.value
        ? t('settings.about.status.available', {version: current.latestVersion ?? ''})
        : t('settings.about.status.availableManual', {version: current.latestVersion ?? ''})
    case 'downloading':
      return t('settings.about.status.downloading', {
        version: current.latestVersion ?? '',
        percent: Math.round(current.percent ?? 0),
      })
    case 'downloaded':
      return current.restartAt
        ? t('settings.about.status.downloaded', {
          version: current.latestVersion ?? '',
          seconds: remainingSeconds.value,
        })
        : t('settings.about.status.downloadedManual', {version: current.latestVersion ?? ''})
    case 'restarting':
      return t('settings.about.status.restarting')
    case 'up-to-date':
      return t('settings.about.status.upToDate')
    case 'error':
      return t('settings.about.status.error', {message: current.error ?? ''})
    default:
      return ''
  }
})

const isUpdateBusy = computed(() => {
  const phase = updaterState.value?.phase
  return phase === 'checking' || phase === 'downloading' || phase === 'restarting'
})

const isRestartReady = computed(() => updaterState.value?.phase === 'downloaded')
const isDownloadReady = computed(() => updaterState.value?.phase === 'available')
const isDownloading = computed(() => updaterState.value?.phase === 'downloading')
const downloadPercent = computed(() => Math.min(100, Math.max(0, Math.round(updaterState.value?.percent ?? 0))))

let disposeUpdaterState: (() => void) | undefined
let disposeNotificationAction: (() => void) | undefined

const loadChangelog = async () => {
  changelogLoading.value = true
  try {
    changelog.value = await window.updater.getChangelog()
    log.info('Changelog loaded', {count: changelog.value.length})
  } catch (error) {
    log.warn('Failed to load changelog', error)
    changelog.value = []
  } finally {
    changelogLoading.value = false
  }
}

const syncUpdater = async () => {
  try {
    const [savedSettings, currentState] = await Promise.all([
      window.updater.getSettings(),
      window.updater.getState(),
    ])
    autoUpdate.value = savedSettings.autoUpdate
    updateInterval.value = savedSettings.updateInterval
    updaterState.value = currentState
    log.info('Updater state synced', {phase: currentState.phase, savedSettings})
    void loadChangelog()
  } catch (error) {
    log.error('Failed to sync updater state', error)
  }
}

const saveUpdaterSettings = async () => {
  try {
    const saved = await window.updater.setSettings({
      autoUpdate: autoUpdate.value,
      updateInterval: updateInterval.value,
    })
    autoUpdate.value = saved.autoUpdate
    updateInterval.value = saved.updateInterval
    log.info('Updater settings saved', saved)
  } catch (error) {
    log.error('Failed to save updater settings', error)
  }
}

const handleAutoUpdateChange = (enabled: string | number | boolean) => {
  autoUpdate.value = Boolean(enabled)
  log.info('Auto update setting changed', {enabled: autoUpdate.value})
  void saveUpdaterSettings()
}

const handleUpdateIntervalChange = (value: string | number | boolean) => {
  updateInterval.value = value as UpdateInterval
  log.info('Update interval setting changed', {interval: updateInterval.value})
  void saveUpdaterSettings()
}

const handleCheckUpdate = async () => {
  log.info('Manual update check triggered')
  try {
    const result = await window.updater.check()
    log.info('Manual update check finished', {phase: result.phase, latestVersion: result.latestVersion})
    if (result.phase === 'up-to-date') {
      ElMessage.success(t('settings.about.messages.upToDate'))
    } else if (result.phase === 'error') {
      ElMessage.error(t('settings.about.messages.checkFailed'))
    } else if (result.latestVersion) {
      ElMessage.success(t('settings.about.messages.updateFound', {version: result.latestVersion}))
    }
  } catch (error) {
    log.error('Manual update check failed', error)
    ElMessage.error(t('settings.about.messages.checkFailed'))
  }
}

const handleRestartUpdate = async () => {
  log.info('Manual update restart triggered')
  try {
    const phase = await window.updater.install()
    log.info('Manual update restart requested', {phase})
  } catch (error) {
    log.error('Manual update restart failed', error)
  }
}

const handleDownloadUpdate = async () => {
  log.info('Manual update download triggered')
  try {
    const phase = await window.updater.download()
    log.info('Manual update download requested', {phase})
  } catch (error) {
    log.error('Manual update download failed', error)
  }
}

const openChangelog = () => {
  changelogVisible.value = true
  log.info('Changelog dialog opened', {count: changelog.value.length})
  void loadChangelog()
}

const handleUpdateButton = () => {
  if (isRestartReady.value) void handleRestartUpdate()
  else if (isDownloadReady.value) void handleDownloadUpdate()
  else void handleCheckUpdate()
}

watch([() => updaterState.value?.phase, () => updaterState.value?.restartAt], ([phase, restartAt]) => {
  if (phase === 'downloaded' && restartAt) startCountdown()
  else stopCountdown()
})

// 发现新版本时发通知提醒用户更新（点击打开设置-关于）；下载完成后发通知（点击立即重启）
const OPEN_UPDATE_SETTINGS_ACTION = 'open-update-settings'
const UPDATE_NOTIFICATION_ACTION = 'install-update'
watch(() => updaterState.value?.phase, async phase => {
  if (phase !== 'available' && phase !== 'downloaded') return
  const version = updaterState.value?.latestVersion ?? ''
  if (phase === 'available') {
    try {
      const shown = await window.notification.show({
        title: t('settings.about.notification.title', {version}),
        body: t('settings.about.notification.availableBody'),
        action: OPEN_UPDATE_SETTINGS_ACTION,
      })
      log.info('Update available notification requested', {shown, version})
    } catch (error) {
      log.warn('Failed to request update available notification', error)
    }
    return
  }
  const restartAt = updaterState.value?.restartAt
  try {
    const shown = await window.notification.show({
      title: t('settings.about.notification.title', {version}),
      body: restartAt
        ? t('settings.about.notification.body', {seconds: remainingSeconds.value})
        : t('settings.about.notification.bodyManual'),
      action: UPDATE_NOTIFICATION_ACTION,
    })
    log.info('Update downloaded notification requested', {shown, version, autoRestart: Boolean(restartAt)})
  } catch (error) {
    log.warn('Failed to request update downloaded notification', error)
  }
})

let openAboutOnShow = false
watch(visible, open => {
  log.info('Settings dialog visibility changed', {open})
  if (open) {
    activeTab.value = openAboutOnShow ? 'about' : 'general'
    openAboutOnShow = false
    syncUpdater()
  }
}, {immediate: true})

onMounted(() => {
  disposeUpdaterState = window.updater.onState(next => {
    log.info('Updater state changed', {phase: next.phase, latestVersion: next.latestVersion, percent: next.percent})
    updaterState.value = next
  })
  disposeNotificationAction = window.notification.onAction(action => {
    log.info('Notification action received', {action})
    if (action === UPDATE_NOTIFICATION_ACTION) {
      void handleRestartUpdate()
    } else if (action === OPEN_UPDATE_SETTINGS_ACTION) {
      openAboutOnShow = !visible.value
      activeTab.value = 'about'
      visible.value = true
      log.info('Update settings opened from notification')
    }
  })
})

onUnmounted(() => {
  disposeUpdaterState?.()
  disposeNotificationAction?.()
  stopCountdown()
})

const feedbackVisible = ref(false)
const feedbackText = ref('')
const feedbackFiles = ref<UploadUserFile[]>([])
const openFeedback = () => {
  feedbackVisible.value = true
  log.info('Feedback dialog opened')
}

const resetDefaults = async () => {
  try {
    await ElMessageBox.confirm(t('settings.resetConfirmMessage'), t('settings.resetConfirmTitle'), {
      type: 'warning',
      confirmButtonText: t('settings.resetConfirmButton'),
      cancelButtonText: t('common.cancel'),
    })
  } catch {
    return
  }
  preference.value = 'system'
  accentColor.value = defaultAccent
  fontSize.value = defaultFontSize
  localeStore.setLocale('zh')
  notificationStore.enabled = true
  autoUpdate.value = true
  updateInterval.value = '6h'
  await window.updater.setSettings({autoUpdate: true, updateInterval: '6h'})
  log.info('Settings reset to defaults')
  ElMessage.success(t('settings.resetSuccess'))
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="t('settings.title')"
    width="min(760px, calc(100vw - 32px))"
    align-center
    append-to-body
  >
    <div class="settings-layout">
      <el-menu :default-active="activeTab" class="settings-menu" @select="handleTabSelect">
        <el-menu-item index="general">
          <el-icon><Setting /></el-icon>
          <template #title>{{ t('settings.tabs.general') }}</template>
        </el-menu-item>
        <el-menu-item index="about">
          <el-icon><InfoFilled /></el-icon>
          <template #title>{{ t('settings.tabs.about') }}</template>
        </el-menu-item>
      </el-menu>
      <div class="settings-content">
        <div v-show="activeTab === 'general'" class="settings-pane">
          <h4 class="setting-group-title">{{ t('settings.appearance') }}</h4>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.language') }}</span>
            <el-select v-model="locale" class="setting-select" :aria-label="t('settings.language')">
              <el-option v-for="item in localeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.theme') }}</span>
            <el-segmented v-model="preference" :options="themeOptions">
              <template #default="{item}">
                <div class="theme-option" :title="item.label" :aria-label="item.label">
                  <el-icon>
                    <Monitor v-if="item.value === 'system'" />
                    <Sunny v-else-if="item.value === 'light'" />
                    <Moon v-else />
                  </el-icon>
                  <span>{{ item.label }}</span>
                </div>
              </template>
            </el-segmented>
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.accentColor') }}</span>
            <div class="accent-swatches">
              <button
                v-for="color in accentColors"
                :key="color"
                type="button"
                class="accent-swatch"
                :class="{'is-active': accentColor === color}"
                :style="{'--swatch-color': color}"
                :aria-label="t('settings.accentColorLabel', {color})"
                :title="color"
                @click="accentColor = color"
              />
              <span
                class="accent-custom-picker"
                :class="{'is-custom': !accentColors.includes(accentColor)}"
                :style="{'--swatch-color': accentColor}"
              >
                <el-color-picker
                  v-model="accentColor"
                  :predefine="accentColors"
                  :clearable="false"
                  size="small"
                  :aria-label="t('settings.customAccent')"
                  :title="t('settings.customAccent')"
                />
              </span>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.fontSize') }}</span>
            <div class="font-size-control">
              <el-slider
                v-model="fontSize"
                :min="12"
                :max="18"
                :step="1"
                :show-tooltip="false"
                class="font-size-slider"
                :aria-label="t('settings.fontSize')"
              />
              <span class="font-size-value">{{ fontSize }} px</span>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.notification') }}</span>
            <el-switch v-model="notifications" :aria-label="t('settings.notification')" />
          </div>
          <div class="settings-reset">
            <el-button :icon="RefreshLeft" @click="resetDefaults">{{ t('settings.reset') }}</el-button>
          </div>
        </div>
        <div v-show="activeTab === 'about'" class="settings-pane settings-pane--about">
          <div class="about-header">
            <el-image src="./logo.png" class="about-logo" />
            <div class="about-meta">
              <strong>Electron Vite</strong>
              <span>
                {{ t('settings.about.version', {version: appVersion}) }}
                <template v-if="updaterState"> · {{ platformLabel }} {{ updaterState.arch }}</template>
              </span>
            </div>
            <div class="about-actions">
              <el-button type="primary" plain :icon="Document" @click="openChangelog">
                {{ t('settings.about.changelog') }}
              </el-button>
              <el-button
                :type="isRestartReady ? 'success' : 'primary'"
                plain
                :icon="isRestartReady ? SwitchButton : isDownloadReady ? Download : Refresh"
                :loading="updaterState?.phase === 'checking'"
                :disabled="isUpdateBusy"
                @click="handleUpdateButton"
              >
                {{ isRestartReady
                  ? t('settings.about.restartNow')
                  : isDownloadReady ? t('settings.about.downloadNow') : t('settings.about.checkUpdate') }}
              </el-button>
            </div>
          </div>

          <div
            v-if="statusText"
            class="update-status"
            :class="{'is-error': updaterState?.phase === 'error'}"
            role="status"
          >
            <span class="update-status__text">{{ statusText }}</span>
            <el-progress
              v-if="isDownloading"
              :percentage="downloadPercent"
              :stroke-width="6"
              :show-text="false"
              class="update-progress"
            />
          </div>

          <section class="about-section">
            <div class="setting-row">
              <span class="setting-label">{{ t('settings.about.autoUpdate') }}</span>
              <el-switch
                v-model="autoUpdate"
                :aria-label="t('settings.about.autoUpdate')"
                @change="handleAutoUpdateChange"
              />
            </div>
            <div class="setting-row">
              <span class="setting-label">{{ t('settings.about.updateInterval') }}</span>
              <el-segmented
                v-model="updateInterval"
                :options="updateIntervalOptions"
                @change="handleUpdateIntervalChange"
              />
            </div>
            <div v-if="officialUrl" class="setting-row">
              <span class="setting-label">{{ t('settings.about.officialUrl') }}</span>
              <el-link type="primary" :href="officialUrl" target="_blank" class="official-link">
                <el-icon><Link /></el-icon>{{ officialUrl }}
              </el-link>
            </div>
          </section>

          <section class="about-section">
            <div class="setting-row">
              <div class="setting-row__info">
                <span class="setting-label">{{ t('settings.about.feedback.title') }}</span>
                <p class="setting-desc">{{ t('settings.about.feedback.description') }}</p>
              </div>
              <el-button type="primary" plain :icon="Promotion" @click="openFeedback">{{ t('settings.about.feedback.submit') }}</el-button>
            </div>
          </section>

          <el-dialog
            v-model="changelogVisible"
            :title="t('settings.about.changelog')"
            width="min(560px, calc(100vw - 32px))"
            align-center
            append-to-body
          >
            <el-scrollbar max-height="360px">
              <div v-if="changelogLoading" class="changelog-empty">{{ t('settings.about.changelogLoading') }}</div>
              <div v-else-if="changelog.length" class="changelog-list">
                <div v-for="release in changelog" :key="release.version" class="changelog">
                  <div class="changelog__head">
                    <strong>v{{ release.version }}</strong>
                    <span>{{ release.date }}</span>
                  </div>
                  <ul v-if="release.items.length">
                    <li v-for="(item, index) in release.items" :key="`${release.version}-${index}`">{{ item }}</li>
                  </ul>
                </div>
              </div>
              <div v-else class="changelog-empty">{{ t('settings.about.changelogEmpty') }}</div>
            </el-scrollbar>
          </el-dialog>

          <el-dialog
            v-model="feedbackVisible"
            :title="t('settings.about.feedback.dialogTitle')"
            width="min(520px, calc(100vw - 32px))"
            align-center
            append-to-body
            :close-on-click-modal="false"
          >
            <div class="feedback-form">
              <el-input
                v-model="feedbackText"
                type="textarea"
                :rows="5"
                resize="none"
                :placeholder="t('settings.about.feedback.placeholder')"
              />
              <el-upload
                v-model:file-list="feedbackFiles"
                action="#"
                :auto-upload="false"
                list-type="picture-card"
                accept="image/*"
                :limit="4"
                class="feedback-upload"
              >
                <el-icon><Plus /></el-icon>
                <template #tip>
                  <div class="feedback-tip">{{ t('settings.about.feedback.uploadTip') }}</div>
                </template>
              </el-upload>
            </div>
            <template #footer>
              <el-button @click="feedbackVisible = false">{{ t('settings.about.feedback.cancel') }}</el-button>
              <el-button type="primary" :icon="Promotion">{{ t('settings.about.feedback.submit') }}</el-button>
            </template>
          </el-dialog>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.settings-layout {
  display: flex;
  gap: 20px;
  height: 560px;
  max-height: calc(100vh - 200px);
}

.settings-menu {
  background: transparent;
  border-right: 1px solid var(--el-border-color-light);
  flex: none;
  padding: 0 8px 0 0;
  width: 112px;
}

.settings-menu :deep(.el-menu-item) {
  height: 38px;
  line-height: 38px;
}

.settings-menu :deep(.el-menu-item.is-active) {
  background: var(--el-color-primary-light-9);
  border-radius: 4px;
}

.settings-content {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 0 6px 0 4px;
}

.settings-pane {
  padding-right: 2px;
}

.settings-pane--about {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.setting-group-title {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
  font-weight: 500;
  margin: 18px 0 0;
}

.setting-group-title:first-child {
  margin-top: 0;
}

.setting-row {
  align-items: center;
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  gap: 24px;
  justify-content: space-between;
  min-height: 54px;
  padding: 10px 0;
}

.setting-row:last-child {
  border-bottom: 0;
}

.setting-label {
  color: var(--el-text-color-primary);
  font-size: calc(14px * var(--app-font-scale));
}

.setting-row__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.setting-desc {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
  margin: 0;
}

.setting-select {
  width: 140px;
}

.theme-option {
  align-items: center;
  display: flex;
  gap: 6px;
}

.accent-swatches {
  align-items: center;
  display: flex;
  gap: 12px;
}

.accent-swatch,
.accent-custom-picker {
  --swatch-color: transparent;
}

.accent-swatch {
  background: var(--swatch-color);
  border: 0;
  border-radius: 50%;
  cursor: pointer;
  height: 24px;
  padding: 0;
  transition: box-shadow var(--el-transition-duration);
  width: 24px;
}

.accent-swatch:hover {
  filter: brightness(1.1);
}

.accent-swatch:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 4px;
}

.accent-swatch.is-active {
  box-shadow: 0 0 0 2px var(--el-bg-color), 0 0 0 4px var(--swatch-color);
}

.accent-custom-picker {
  align-items: center;
  display: inline-flex;
}

.accent-custom-picker :deep(.el-color-picker__icon) {
  display: none;
}

.accent-custom-picker :deep(.el-color-picker__trigger) {
  border-radius: 50%;
  padding: 0;
}

.accent-custom-picker :deep(.el-color-picker__color) {
  border: 0;
  border-radius: 50%;
}

.accent-custom-picker:not(.is-custom) :deep(.el-color-picker__color) {
  display: none;
}

.accent-custom-picker:not(.is-custom) :deep(.el-color-picker__trigger)::after {
  background:
    linear-gradient(var(--el-text-color-secondary), var(--el-text-color-secondary)) center / 12px 1px no-repeat,
    linear-gradient(var(--el-text-color-secondary), var(--el-text-color-secondary)) center / 1px 12px no-repeat;
  content: '';
  height: 12px;
  width: 12px;
}

.accent-custom-picker.is-custom :deep(.el-color-picker__trigger) {
  border-color: transparent;
  box-shadow: 0 0 0 2px var(--el-bg-color), 0 0 0 4px var(--swatch-color);
}

.font-size-control {
  align-items: center;
  display: flex;
  gap: 12px;
}

.font-size-slider {
  width: 180px;
}

.font-size-value {
  color: var(--el-text-color-secondary);
  font-size: calc(13px * var(--app-font-scale));
  min-width: 42px;
  text-align: right;
}

.about-header {
  align-items: center;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  display: flex;
  gap: 14px;
  padding: 14px 16px;
}

.about-logo {
  border-radius: 10px;
  flex: none;
  height: 52px;
  width: 52px;
}

.about-meta {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.about-meta strong {
  font-size: calc(16px * var(--app-font-scale));
}

.about-meta span {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
}

.about-actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.about-section {
  display: flex;
  flex-direction: column;
}

.update-status {
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 16px;
}

.update-status__text {
  color: var(--el-text-color-regular);
  font-size: calc(13px * var(--app-font-scale));
}

.update-status.is-error .update-status__text {
  color: var(--el-color-danger);
}

.update-progress {
  width: 100%;
}

.changelog-empty {
  color: var(--el-text-color-secondary);
  font-size: calc(13px * var(--app-font-scale));
  padding: 12px 16px;
}

.feedback-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.changelog-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 6px;
}

.changelog {
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 12px 16px;
}

.changelog__head {
  align-items: center;
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.changelog__head strong {
  font-size: calc(14px * var(--app-font-scale));
}

.changelog__head span {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
}

.changelog ul {
  color: var(--el-text-color-regular);
  font-size: calc(13px * var(--app-font-scale));
  margin: 0;
  padding-left: 18px;
}

.changelog li + li {
  margin-top: 4px;
}

.official-link :deep(.el-link__inner) {
  align-items: center;
  display: inline-flex;
  gap: 6px;
}

.settings-reset {
  display: flex;
  justify-content: flex-end;
  padding: 16px 0 4px;
}

.feedback-upload :deep(.el-upload),
.feedback-upload :deep(.el-upload-list) {
  --el-upload-picture-card-size: 76px;
}

.feedback-tip {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
}
</style>
