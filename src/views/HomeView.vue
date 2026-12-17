<script setup lang="ts">
import {useI18n} from 'vue-i18n'
import { GlassButton, GlassCard, toast } from '@thegw/liquidglass-vue'

defineOptions({ name: 'home' })

const {t} = useI18n()
const showMessage = () => { toast('这是一条模拟消息') }
</script>

<template>
  <div class="page workspace-page">
    <GlassCard class="hero">
      <div class="hero-content">
        <div>
          <h1>{{ t('home.title') }}</h1>
          <p class="hero-text">{{ t('home.description') }}</p>
        </div>
        <GlassButton material="tinted" class="btn-primary" @click="showMessage">模拟消息</GlassButton>
      </div>
    </GlassCard>
  </div>
</template>

<style scoped>
.hero {
  border-radius: 24px;
  padding: 24px;
}

.hero-content {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
}

.hero h1 {
  font-size: 22px;
  margin: 0 0 8px;
}

.hero-text {
  color: var(--app-text-secondary);
  margin: 0;
  max-width: 560px;
}

@media (max-width: 640px) {
  .hero {
    padding: 18px;
  }
}
</style>
