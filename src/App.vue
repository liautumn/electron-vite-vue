<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import {Bell, Expand, Fold, Setting} from '@element-plus/icons-vue'
import { useThemeStore } from './stores/theme'
import { useSidebarStore } from './stores/sidebar'
import { useNotificationStore } from './stores/notification'
import {menuItems} from './menu/menu'
import SettingsDialog from './components/SettingsDialog.vue'
import {createLogger} from './utils/logger'

const log = createLogger('app-shell')

const themeStore = useThemeStore()
const { resolvedTheme } = storeToRefs(themeStore)

watch(
  resolvedTheme,
  (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  },
  { immediate: true }
)

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const elementLocale = computed(() => (locale.value === 'zh' ? zhCn : en))
const compactQuery = window.matchMedia('(max-width: 760px)')
const isCompact = ref(compactQuery.matches)
// 窄屏抽屉始终展开，忽略桌面端的收缩状态
const sidebarStore = useSidebarStore()
const { collapsed } = storeToRefs(sidebarStore)
const menuCollapsed = computed(() => collapsed.value && !isCompact.value)
const navigationOpen = ref(false)
const settingsVisible = ref(false)
const updateCompact = () => { isCompact.value = compactQuery.matches }

onMounted(() => compactQuery.addEventListener('change', updateCompact))
onUnmounted(() => compactQuery.removeEventListener('change', updateCompact))
watch(isCompact, compact => { log.info('Layout mode changed', {compact}) })
watch(navigationOpen, open => { if (isCompact.value) log.info('Navigation drawer toggled', {open}) })
watch(() => route.fullPath, () => { navigationOpen.value = false })
watch(
  [() => route.meta.title, locale],
  () => {
    const titleKey = typeof route.meta.title === 'string' ? route.meta.title : ''
    document.title = titleKey ? t(titleKey) : ''
    // 同步给读屏软件，否则会按错误语音朗读
    document.documentElement.lang = locale.value
  },
  { immediate: true }
)

const handleMenuSelect = (routeName: string) => {
  void router.push({name: routeName})
  // 点击当前页的菜单项不会触发路由变化，这里直接收起抽屉
  navigationOpen.value = false
}

const notificationStore = useNotificationStore()
const { messages } = storeToRefs(notificationStore)
const formatMessageTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit', hour12: false})
</script>

<template>
  <el-config-provider :locale="elementLocale">
  <el-container class="app-layout" @keydown.esc="navigationOpen = false">
    <button v-if="isCompact && navigationOpen" class="sidebar-backdrop" :aria-label="t('layout.closeNav')" @click="navigationOpen = false" />
    <el-aside
      v-show="!isCompact || navigationOpen"
      id="app-navigation"
      class="app-sidebar"
      :class="{'is-collapsed': menuCollapsed}"
      :width="menuCollapsed ? '64px' : '208px'"
    >
      <div class="app-brand">
        <el-image src="./logo.png" style="width: 40px; height: 40px"/>
        <div v-show="!menuCollapsed">
          <strong>Electron Vite</strong>
          <span>{{ t('layout.console') }}</span>
        </div>
      </div>
      <el-scrollbar class="sidebar-scrollbar">
        <el-menu
          :default-active="String(route.name ?? '')"
          :default-openeds="['demos']"
          :collapse="menuCollapsed"
          :collapse-transition="false"
          :popper-effect="resolvedTheme === 'dark' ? 'dark' : 'light'"
          class="app-menu"
          @select="handleMenuSelect"
        >
          <template v-for="item in menuItems" :key="item.routeName">
            <el-menu-item v-if="!item.children?.length" :index="item.routeName">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ t(item.labelKey) }}</template>
            </el-menu-item>
            <el-sub-menu v-else :index="item.routeName">
              <template #title>
                <el-icon><component :is="item.icon" /></el-icon>
                <span>{{ t(item.labelKey) }}</span>
              </template>
              <el-menu-item
                v-for="child in item.children"
                :key="child.routeName"
                :index="child.routeName"
              >
                <el-icon><component :is="child.icon" /></el-icon>
                <template #title>{{ t(child.labelKey) }}</template>
              </el-menu-item>
            </el-sub-menu>
          </template>
        </el-menu>
      </el-scrollbar>
      <div v-if="!isCompact" class="sidebar-footer">
        <el-button
          text
          :icon="Setting"
          :aria-label="t('layout.settings')"
          :title="t('layout.settings')"
          @click="settingsVisible = true"
        >
          <span v-if="!menuCollapsed">{{ t('layout.settings') }}</span>
        </el-button>
        <el-button
          text
          :icon="menuCollapsed ? Expand : Fold"
          :aria-label="t(menuCollapsed ? 'layout.expandNav' : 'layout.collapseNav')"
          :title="t(menuCollapsed ? 'layout.expandNav' : 'layout.collapseNav')"
          @click="sidebarStore.toggleCollapsed()"
        >
          <span v-if="!menuCollapsed">{{ t('layout.collapseNav') }}</span>
        </el-button>
      </div>
    </el-aside>

    <el-container class="app-workspace">
      <el-header class="app-header">
        <div class="app-toolbar">
          <div class="page-heading-group">
            <el-button v-if="isCompact" text :icon="Expand" :aria-label="t('layout.switchNav')" aria-controls="app-navigation" :aria-expanded="navigationOpen" @click="navigationOpen = !navigationOpen" />
            <div class="page-context">
              <span class="page-context__label">{{ route.matched.length > 1 ? t(String(route.matched[0]?.meta.title ?? '')) : t('layout.console') }}</span>
              <strong>{{ route.meta.title ? t(String(route.meta.title)) : t('layout.workspace') }}</strong>
            </div>
          </div>
          <el-popover placement="bottom-end" :width="320" trigger="click" popper-class="message-popover">
            <template #reference>
              <el-badge :value="messages.length" :max="99" :hidden="!messages.length" class="message-trigger">
                <el-button text circle :icon="Bell" :aria-label="t('layout.messages')" :title="t('layout.messages')" />
              </el-badge>
            </template>
            <div class="message-panel">
              <div class="message-panel__header">
                <span>{{ t('layout.messages') }}</span>
                <el-button v-if="messages.length" link type="primary" size="small" @click="notificationStore.clear()">{{ t('layout.clearMessages') }}</el-button>
              </div>
              <el-scrollbar max-height="300px">
                <ul v-if="messages.length" class="message-list">
                  <li v-for="item in messages" :key="item.id" class="message-item">
                    <div class="message-item__head">
                      <strong>{{ item.title }}</strong>
                      <time>{{ formatMessageTime(item.timestamp) }}</time>
                    </div>
                    <p>{{ item.content }}</p>
                  </li>
                </ul>
                <el-empty v-else :description="t('layout.noMessages')" :image-size="56" />
              </el-scrollbar>
            </div>
          </el-popover>
        </div>
      </el-header>

      <el-main class="app-page-container">
        <div class="app-content">
          <router-view />
        </div>
      </el-main>

      <el-footer class="app-footer">
        <div class="app-footer__inner">
          <!-- 窄屏下侧栏是抽屉，没有底部按钮区，这里补上入口 -->
          <div v-if="isCompact" class="app-footer__actions">
            <el-button
              text
              :icon="Setting"
              :aria-label="t('layout.settings')"
              :title="t('layout.settings')"
              @click="settingsVisible = true"
            >
              {{ t('layout.settings') }}
            </el-button>
            <el-button
              text
              :icon="navigationOpen ? Fold : Expand"
              :aria-label="t(navigationOpen ? 'layout.collapseNav' : 'layout.expandNav')"
              :title="t(navigationOpen ? 'layout.collapseNav' : 'layout.expandNav')"
              aria-controls="app-navigation"
              :aria-expanded="navigationOpen"
              @click="navigationOpen = !navigationOpen"
            >
              {{ t(navigationOpen ? 'layout.collapseNav' : 'layout.expandNav') }}
            </el-button>
          </div>
          <span>electron-vite-vue demo ©2026 Created by autumn</span>
        </div>
      </el-footer>
    </el-container>
  </el-container>
  <SettingsDialog v-model="settingsVisible" />
  </el-config-provider>
</template>

<style scoped>
.app-layout {
  height: 100vh;
  height: 100dvh;
  background: var(--el-bg-color-page);
}

.app-sidebar {
  background: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-light);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: width var(--el-transition-duration);
}

.app-brand {
  align-items: center;
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  flex: none;
  gap: 12px;
  height: 65px;
  padding: 0 18px;
}

.app-brand strong,
.app-brand span {
  display: block;
  letter-spacing: 0;
  white-space: nowrap;
}

.app-brand strong {
  font-size: calc(15px * var(--app-font-scale));
}

.app-brand span {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
  margin-top: 3px;
}

.app-sidebar.is-collapsed .app-brand {
  gap: 0;
  justify-content: center;
  padding: 0;
}

.sidebar-scrollbar {
  flex: 1;
  min-height: 0;
}

.sidebar-footer {
  border-top: 1px solid var(--el-border-color-lighter);
  display: flex;
  flex: none;
  padding: 0 4px;
}

.sidebar-footer :deep(.el-button) {
  flex: 1;
  margin: 0;
  min-width: 0;
  padding-left: 0;
  padding-right: 0;
}

.app-workspace {
  min-width: 0;
}

.app-header {
  height: auto;
  background: color-mix(in srgb, var(--el-bg-color) 92%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--el-border-color-light);
  color: var(--el-text-color-primary);
  padding: 0 20px;
}

.app-toolbar {
  align-items: center;
  display: flex;
  gap: 16px;
  min-height: 64px;
  justify-content: space-between;
}

.app-menu {
  background: transparent;
  border-right: 0;
  padding: 10px 8px;
}

.app-menu.el-menu--collapse {
  padding: 10px 0;
}

.app-menu :deep(.el-menu-item),
.app-menu :deep(.el-sub-menu__title) {
  height: auto;
  line-height: 1.4;
  min-height: 42px;
  white-space: normal;
}

.page-context {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.page-heading-group {
  align-items: center;
  display: flex;
  gap: 8px;
  min-width: 0;
}

.page-context strong {
  font-size: calc(16px * var(--app-font-scale));
  overflow-wrap: anywhere;
}

.app-menu :deep(.el-menu-item.is-active) {
  background: var(--el-color-primary-light-9);
  border-radius: 4px;
}

.page-context__label {
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
}

.message-trigger :deep(.el-button) {
  font-size: calc(20px * var(--app-font-scale));
  height: 36px;
  width: 36px;
}

:global(.message-popover .message-panel__header) {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

:global(.message-popover .message-list) {
  display: flex;
  flex-direction: column;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

:global(.message-popover .message-item) {
  background: var(--el-fill-color-light);
  border-radius: 6px;
  padding: 10px 12px;
}

:global(.message-popover .message-item__head) {
  align-items: baseline;
  display: flex;
  gap: 8px;
  justify-content: space-between;
}

:global(.message-popover .message-item__head strong) {
  font-size: calc(13px * var(--app-font-scale));
}

:global(.message-popover .message-item__head time) {
  color: var(--el-text-color-secondary);
  flex: none;
  font-size: calc(12px * var(--app-font-scale));
}

:global(.message-popover .message-item p) {
  color: var(--el-text-color-regular);
  font-size: calc(12.5px * var(--app-font-scale));
  line-height: 1.5;
  margin: 4px 0 0;
}

.app-page-container {
  background: var(--el-bg-color-page);
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: auto;
  padding: 16px 20px;
}

.app-content {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
}

.app-footer {
  background: var(--el-bg-color);
  border-top: 1px solid var(--el-border-color-light);
  color: var(--el-text-color-secondary);
  height: auto;
}

.app-footer__inner {
  align-items: center;
  display: flex;
  font-size: calc(12px * var(--app-font-scale));
  justify-content: center;
  padding: 7px 12px;
}

.app-footer__actions {
  display: flex;
  flex: none;
}

.sidebar-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1999;
  border: 0;
  background: rgb(0 0 0 / 40%);
}

@media (max-width: 760px) {
  .app-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 2000;
    width: 224px !important;
  }

  .app-header {
    padding: 0 16px;
  }

  .app-toolbar {
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 0;
  }

  .app-page-container {
    padding: 14px 16px;
  }

  .app-footer__inner {
    justify-content: space-between;
    padding: 2px 8px 2px 4px;
  }

  .app-footer__inner > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
