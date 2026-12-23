<script setup lang="ts">
import {onUnmounted, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {ElMessage} from 'element-plus'
import {Bell, Coin, Connection, Document, Guide, Refresh, Setting} from '@element-plus/icons-vue'
import {useNotificationStore} from '../stores/notification'

defineOptions({ name: 'home' })

const {t} = useI18n()
const notificationStore = useNotificationStore()

// 延迟发送，便于切换到其他窗口测试后台系统通知
const TEST_MESSAGE_DELAY = 3000
const testMessagePending = ref(false)
let testMessageTimer: number | undefined
const sendTestMessage = () => {
  if (testMessagePending.value) return
  testMessagePending.value = true
  ElMessage.info('3 秒后发送测试消息，可切换到其他窗口查看系统通知')
  testMessageTimer = window.setTimeout(() => {
    testMessagePending.value = false
    notificationStore.push('测试消息', '这是一条来自首页的测试消息')
  }, TEST_MESSAGE_DELAY)
}
onUnmounted(() => {
  if (testMessageTimer !== undefined) window.clearTimeout(testMessageTimer)
})

const stats = [
  {value: '45.7', labelKey: 'home.stats.electron'},
  {value: '3.5', labelKey: 'home.stats.vue'},
  {value: '8.4', labelKey: 'home.stats.vite'},
  {value: '4', labelKey: 'home.stats.demos'},
] as const

const features = [
  {icon: Guide, titleKey: 'home.features.routing.title', descriptionKey: 'home.features.routing.description'},
  {icon: Setting, titleKey: 'home.features.settings.title', descriptionKey: 'home.features.settings.description'},
  {icon: Refresh, titleKey: 'home.features.updater.title', descriptionKey: 'home.features.updater.description'},
  {icon: Document, titleKey: 'home.features.logging.title', descriptionKey: 'home.features.logging.description'},
  {icon: Connection, titleKey: 'home.features.device.title', descriptionKey: 'home.features.device.description'},
  {icon: Coin, titleKey: 'home.features.storage.title', descriptionKey: 'home.features.storage.description'},
] as const
</script>

<template>
  <div class="page workspace-page home-page">
    <div class="bento-grid">
      <section class="hero">
        <div class="hero-inner">
          <h1>{{ t('home.title') }}</h1>
          <p class="hero-text">{{ t('home.description') }}</p>
          <div class="hero-actions">
            <el-button type="primary" :icon="Bell" :loading="testMessagePending" @click="sendTestMessage">{{ t('home.testMessage') }}</el-button>
          </div>
        </div>
      </section>

      <div v-for="stat in stats" :key="stat.labelKey" class="home-card stat-card">
        <strong>{{ stat.value }}</strong>
        <span>{{ t(stat.labelKey) }}</span>
      </div>

      <article v-for="feature in features" :key="feature.titleKey" class="home-card feature-card">
        <div class="feature-icon">
          <el-icon><component :is="feature.icon" /></el-icon>
        </div>
        <h3>{{ t(feature.titleKey) }}</h3>
        <p>{{ t(feature.descriptionKey) }}</p>
      </article>
    </div>
  </div>
</template>

<style scoped>
.bento-grid {
  --row-hero: 1.4fr;
  --row-stats: 1fr;
  --row-features: 1.6fr;
  display: grid;
  flex: 1;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-template-rows: var(--row-hero) var(--row-stats) var(--row-features) var(--row-features);
  gap: 16px;
  min-width: 0;
}

.hero {
  grid-column: 1 / -1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 32px;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 12px;
  background: var(--el-color-primary-light-9);
  box-shadow: var(--el-box-shadow);
}

.hero-inner {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hero h1 {
  font-size: calc(24px * var(--app-font-scale));
  margin: 0;
}

.hero-text {
  margin: 0;
}

.hero-actions {
  margin-top: 8px;
}

.home-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow-light);
  transition: transform .18s ease, box-shadow .18s ease;
}

.home-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--el-box-shadow);
}

.stat-card {
  grid-column: span 3;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.stat-card strong {
  font-size: calc(20px * var(--app-font-scale));
  font-weight: 600;
  line-height: 1.25;
}

.stat-card span {
  font-size: calc(13px * var(--app-font-scale));
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.feature-card {
  grid-column: span 4;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.feature-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-bottom: 10px;
  border-radius: 8px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: calc(17px * var(--app-font-scale));
}

.feature-card h3 {
  font-size: calc(14px * var(--app-font-scale));
  font-weight: 600;
  margin: 0 0 4px;
}

.feature-card p {
  margin: 0;
  font-size: calc(12.5px * var(--app-font-scale));
  line-height: 1.55;
  color: var(--el-text-color-secondary);
}

@media (max-width: 760px) {
  .bento-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: none;
  }

  .hero,
  .feature-card {
    grid-column: 1 / -1;
  }

  .stat-card {
    grid-column: span 1;
  }
}
</style>
