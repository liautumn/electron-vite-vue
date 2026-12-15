<script setup lang="ts">
import {useI18n} from 'vue-i18n'

defineOptions({ name: 'home' })

const {t} = useI18n()
</script>

<template>
  <div class="page workspace-page">
    <el-card shadow="never" class="hero">
      <div>
        <h1>{{ t('home.title') }}</h1>
        <p class="hero-text">{{ t('home.description') }}</p>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.hero {
  background: var(--el-bg-color);
  border-color: var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);
}

.hero :deep(.el-card__body) {
  padding: 24px;
}

.hero h1 {
  font-size: 22px;
  margin: 0 0 8px;
}

.hero-text {
  margin: 0;
  max-width: 560px;
}

@media (max-width: 640px) {
  .hero :deep(.el-card__body) {
    padding: 18px;
  }
}
</style>
