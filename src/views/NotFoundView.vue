<script setup lang="ts">
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'

defineOptions({ name: 'not-found' })

const {t} = useI18n()
const router = useRouter()

const goHome = () => {
  router.replace({name: 'home'})
}
</script>

<template>
  <div class="not-found">
    <div class="code">404</div>
    <p class="message">{{ t('notFound.message') }}</p>
    <div class="actions">
      <el-button type="primary" @click="goHome">{{ t('notFound.backHome') }}</el-button>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  min-height: 320px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.code {
  font-size: calc(64px * var(--app-font-scale));
  font-weight: 700;
  letter-spacing: 0;
}

.message {
  color: var(--app-text-secondary);
}

.actions {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.link {
  color: var(--el-color-primary);
}
</style>
