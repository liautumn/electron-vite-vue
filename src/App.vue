<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import { storeToRefs } from 'pinia'
import {useRoute, useRouter} from 'vue-router'
import {Expand, Monitor, Moon, Sunny} from '@element-plus/icons-vue'
import { GlassButton, GlassCard, GlassSelect, GlassTabs, GlassToaster } from '@thegw/liquidglass-vue'
import { useThemeStore, type ThemePreference } from './stores/theme'
import { useLocaleStore } from './stores/locale'
import type { AppLocale } from './i18n'
import {menuItems} from './menu/menu'

const themeStore = useThemeStore()
const { preference, resolvedTheme } = storeToRefs(themeStore)

const localeStore = useLocaleStore()
const { locale } = storeToRefs(localeStore)
const localeOptions: { label: string; value: AppLocale }[] = [
  { label: '简体中文', value: 'zh' },
  { label: 'English', value: 'en' },
]

const themeOptions: { label: string; value: ThemePreference }[] = [
  { label: '跟随系统', value: 'system' },
  { label: '浅色', value: 'light' },
  { label: '暗黑', value: 'dark' }
]

const localeValue = computed<string | null>({
  get: () => locale.value,
  set: (value) => {
    if (value === 'zh' || value === 'en') locale.value = value
  },
})

const themeValue = computed<string | null>({
  get: () => preference.value,
  set: (value) => {
    if (value === 'system' || value === 'light' || value === 'dark') preference.value = value
  },
})

watch(
  resolvedTheme,
  (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  },
  { immediate: true }
)

const route = useRoute()
const router = useRouter()
const compactQuery = window.matchMedia('(max-width: 760px)')
const isCompact = ref(compactQuery.matches)
const navigationOpen = ref(false)
const updateCompact = () => { isCompact.value = compactQuery.matches }

onMounted(() => compactQuery.addEventListener('change', updateCompact))
onUnmounted(() => compactQuery.removeEventListener('change', updateCompact))
watch(() => route.fullPath, () => { navigationOpen.value = false })

const logoUrl = './logo.png'
const handleMenuSelect = (routeName: string) => {
  void router.push({name: routeName})
}

const isMenuActive = (routeName: string) => String(route.name ?? '') === routeName
</script>

<template>
  <div class="app-layout" @keydown.esc="navigationOpen = false">
    <button v-if="isCompact && navigationOpen" class="sidebar-backdrop" aria-label="关闭导航" @click="navigationOpen = false" />
    <GlassCard v-show="!isCompact || navigationOpen" id="app-navigation" class="app-sidebar">
      <div class="app-brand">
        <img class="brand-logo" :src="logoUrl" alt="" width="40" height="40" />
        <div>
          <strong>Electron Vite</strong>
          <span>Device Console</span>
        </div>
      </div>
      <nav class="app-nav" aria-label="主导航">
        <template v-for="item in menuItems" :key="item.routeName">
          <template v-if="item.children?.length">
            <GlassButton
              v-for="child in item.children"
              :key="child.routeName"
              class="nav-button"
              :class="{ 'nav-button--active': isMenuActive(child.routeName) }"
              :material="isMenuActive(child.routeName) ? 'tinted' : 'clear'"
              @click="handleMenuSelect(child.routeName)"
            >
              {{ child.label }}
            </GlassButton>
          </template>
          <GlassButton
            v-else
            class="nav-button"
            :class="{ 'nav-button--active': isMenuActive(item.routeName) }"
            :material="isMenuActive(item.routeName) ? 'tinted' : 'clear'"
            @click="handleMenuSelect(item.routeName)"
          >
            {{ item.label }}
          </GlassButton>
        </template>
      </nav>
    </GlassCard>

    <div class="app-workspace">
      <GlassCard class="app-header">
        <div class="app-toolbar">
          <div class="page-heading-group">
            <GlassButton v-if="isCompact" class="icon-button" aria-label="切换导航" aria-controls="app-navigation" :aria-expanded="navigationOpen" @click="navigationOpen = !navigationOpen">
              <template #icon><Expand aria-hidden="true" /></template>
            </GlassButton>
            <div class="page-context">
              <strong>{{ route.meta.title ?? '工作台' }}</strong>
            </div>
          </div>
          <div class="toolbar-actions">
            <div class="locale-select">
              <GlassSelect v-model="localeValue" compact label="语言" :options="localeOptions" />
            </div>
            <GlassTabs v-model="themeValue" class="theme-toggle" :options="themeOptions" label="主题" size="sm">
              <template #icon="{ option }">
                <Monitor v-if="option.value === 'system'" aria-hidden="true" />
                <Sunny v-else-if="option.value === 'light'" aria-hidden="true" />
                <Moon v-else aria-hidden="true" />
              </template>
            </GlassTabs>
          </div>
        </div>
      </GlassCard>

      <main class="app-page-container">
        <div class="app-content">
          <router-view />
        </div>
      </main>

      <GlassCard class="app-footer">
        <div class="app-footer__inner">electron-vite-vue demo ©2026 Created by autumn</div>
      </GlassCard>
    </div>
    <GlassToaster side="bottom" title="通知" :labels="{ less: '收起', clear: '清空' }" />
  </div>
</template>

<style scoped>
.app-layout {
  height: 100vh;
  height: 100dvh;
  display: flex;
  gap: 12px;
  padding: 12px;
  overflow: hidden;
}

.app-sidebar {
  width: 208px;
  flex: none;
  min-height: 0;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.app-brand {
  align-items: center;
  border-bottom: 1px solid var(--app-divider);
  display: flex;
  flex: none;
  gap: 12px;
  height: 65px;
  padding: 0 18px;
}

.brand-logo {
  flex: none;
  border-radius: 10px;
}

.app-brand strong,
.app-brand span {
  display: block;
  letter-spacing: 0;
  white-space: nowrap;
}

.app-brand strong {
  font-size: 15px;
}

.app-brand span {
  color: var(--app-text-secondary);
  font-size: 12px;
  margin-top: 3px;
}

.app-nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
}

.nav-button {
  justify-content: flex-start;
  width: 100%;
}

.nav-button--active {
  background: #006be6;
  color: #fff;
}

.app-workspace {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  min-width: 0;
}

.app-header {
  flex: none;
  border-radius: 20px;
  color: var(--app-text-primary);
  padding: 0 20px;
}

.app-toolbar {
  align-items: center;
  display: flex;
  gap: 16px;
  justify-content: space-between;
  min-height: 64px;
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
  font-size: 16px;
  overflow-wrap: anywhere;
}

.toolbar-actions {
  align-items: center;
  display: flex;
  flex: none;
  gap: 12px;
}

.locale-select {
  flex: none;
  width: 116px;
}

.locale-select :deep([role='combobox']) {
  justify-content: space-between;
  padding-inline: 14px;
  width: 100%;
}

.theme-toggle {
  flex: none;
}

.icon-button {
  padding-inline: 0;
  width: 2.5rem;
}

.app-page-container {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow: hidden auto;
  padding: 2px;
}

.app-content {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
}

.app-footer {
  border-radius: 16px;
  color: var(--app-text-secondary);
  flex: none;
}

.app-footer__inner {
  font-size: 12px;
  padding: 7px 12px;
  text-align: center;
}

.sidebar-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1999;
  border: 0;
  background: rgb(0 0 0 / 40%);
}

@media (max-width: 760px) {
  .app-layout {
    gap: 8px;
    padding: 8px;
  }

  .app-sidebar {
    position: fixed;
    inset: 8px auto 8px 8px;
    z-index: 2000;
    width: 224px !important;
  }

  .app-header {
    padding: 0 14px;
  }

  .app-toolbar {
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 0;
  }

  .toolbar-actions {
    gap: 8px;
    flex-wrap: wrap;
  }

  .app-page-container {
    padding: 0;
  }

  .app-footer {
    display: none;
  }
}
</style>
