<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {storeToRefs} from 'pinia'
import {ElMessage, ElMessageBox, type UploadUserFile} from 'element-plus'
import {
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

const autoStart = ref(false)
const syncAutoStart = async () => {
  autoStart.value = await window.autoStart.isEnabled()
}
const handleAutoStartChange = async (enabled: string | number | boolean) => {
  autoStart.value = await window.autoStart.setEnabled(Boolean(enabled))
}

const confirmOnExit = ref(true)
const syncConfirmOnExit = async () => {
  confirmOnExit.value = await window.confirmOnExit.isEnabled()
}
const handleConfirmOnExitChange = async (enabled: string | number | boolean) => {
  confirmOnExit.value = await window.confirmOnExit.setEnabled(Boolean(enabled))
}

watch(visible, open => {
  log.info('Settings dialog visibility changed', {open})
  if (open) {
    syncAutoStart()
    syncConfirmOnExit()
  }
}, {immediate: true})
watch(activeTab, tab => { log.info('Settings tab changed', {tab}) })

const notificationStore = useNotificationStore()
const {enabled: notifications} = storeToRefs(notificationStore)

const appVersion = pkg.version
const changelog = [
  {
    version: appVersion,
    date: '2026-12-22',
    items: [
      '新增设置中心，支持强调色、文字大小、开机自启等个性化配置',
      '侧边栏菜单支持图标展示与收缩状态记忆',
      '新增关于页面，提供版本信息、自动更新与反馈入口',
    ],
  },
]
const autoUpdate = ref(true)
const updateInterval = ref('6h')
const updateIntervalOptions = computed(() => [
  {label: t('settings.about.intervals.m30'), value: '30m'},
  {label: t('settings.about.intervals.h1'), value: '1h'},
  {label: t('settings.about.intervals.h6'), value: '6h'},
  {label: t('settings.about.intervals.h24'), value: '24h'},
])
const officialUrl = 'https://github.com/liautumn/electron-vite-vue'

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
  autoStart.value = await window.autoStart.setEnabled(false)
  confirmOnExit.value = await window.confirmOnExit.setEnabled(true)
  log.info('Settings reset to defaults')
  ElMessage.success(t('settings.resetSuccess'))
}

const feedbackVisible = ref(false)
const feedbackText = ref('')
const feedbackFiles = ref<UploadUserFile[]>([])
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="t('settings.title')"
    width="min(760px, calc(100vw - 32px))"
    align-center
    append-to-body
  >
    <el-tabs v-model="activeTab" tab-position="left" class="settings-tabs">
      <el-tab-pane name="general">
        <template #label>
          <span class="settings-tab-label">
            <el-icon><Setting /></el-icon>{{ t('settings.tabs.general') }}
          </span>
        </template>
        <div class="settings-pane">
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
            <span class="setting-label">{{ t('settings.autoStart') }}</span>
            <el-switch v-model="autoStart" :aria-label="t('settings.autoStart')" @change="handleAutoStartChange" />
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.notification') }}</span>
            <el-switch v-model="notifications" :aria-label="t('settings.notification')" />
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('settings.confirmOnExit') }}</span>
            <el-switch v-model="confirmOnExit" :aria-label="t('settings.confirmOnExit')" @change="handleConfirmOnExitChange" />
          </div>
          <div class="settings-reset">
            <el-button :icon="RefreshLeft" @click="resetDefaults">{{ t('settings.reset') }}</el-button>
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane name="about">
        <template #label>
          <span class="settings-tab-label">
            <el-icon><InfoFilled /></el-icon>{{ t('settings.tabs.about') }}
          </span>
        </template>
        <div class="settings-pane settings-pane--about">
          <div class="about-header">
            <el-image src="./logo.png" class="about-logo" />
            <div class="about-meta">
              <strong>Electron Vite</strong>
              <span>{{ t('settings.about.version', {version: appVersion}) }}</span>
            </div>
            <el-button type="primary" plain :icon="Refresh">{{ t('settings.about.checkUpdate') }}</el-button>
          </div>

          <section class="about-section">
            <h4 class="about-section__title">{{ t('settings.about.changelog') }}</h4>
            <el-scrollbar max-height="200px">
              <div class="changelog-list">
                <div v-for="release in changelog" :key="release.version" class="changelog">
                  <div class="changelog__head">
                    <strong>v{{ release.version }}</strong>
                    <span>{{ release.date }}</span>
                  </div>
                  <ul>
                    <li v-for="item in release.items" :key="item">{{ item }}</li>
                  </ul>
                </div>
              </div>
            </el-scrollbar>
          </section>

          <section class="about-section">
            <div class="setting-row">
              <span class="setting-label">{{ t('settings.about.autoUpdate') }}</span>
              <el-switch v-model="autoUpdate" :aria-label="t('settings.about.autoUpdate')" />
            </div>
            <div class="setting-row">
              <span class="setting-label">{{ t('settings.about.updateInterval') }}</span>
              <el-segmented v-model="updateInterval" :options="updateIntervalOptions" />
            </div>
            <div class="setting-row">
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
              <el-button type="primary" plain :icon="Promotion" @click="feedbackVisible = true">{{ t('settings.about.feedback.submit') }}</el-button>
            </div>
          </section>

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
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<style scoped>
.settings-tabs {
  height: 560px;
  max-height: calc(100vh - 200px);
}

.settings-tabs :deep(.el-tabs__header.is-left) {
  margin-right: 20px;
  min-width: 112px;
}

.settings-tabs :deep(.el-tabs__item.is-left) {
  height: 38px;
  justify-content: center;
  padding: 0 8px;
  text-align: center;
}

.settings-tabs :deep(.el-tabs__content) {
  min-width: 0;
  overflow-y: auto;
  padding: 0 6px 0 4px;
}

.settings-tab-label {
  align-items: center;
  display: inline-flex;
  gap: 8px;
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

.about-section {
  display: flex;
  flex-direction: column;
}

.about-section__title {
  font-size: calc(14px * var(--app-font-scale));
  font-weight: 600;
  margin: 0 0 8px;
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
