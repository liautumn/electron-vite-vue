import {defineStore} from 'pinia'
import {computed, onScopeDispose, ref, watch} from 'vue'
import {createLogger} from '../utils/logger'

const log = createLogger('theme')

// 主题偏好类型：表示用户选择的主题模式
// light   ：强制浅色主题
// dark    ：强制深色主题
// system  ：跟随系统主题
export type ThemePreference = 'light' | 'dark' | 'system'
// 最终生效的主题类型
// 不包含 system，因为 system 会被解析为 light 或 dark
export type ResolvedTheme = 'light' | 'dark'

// 强调色预设，默认橙色
export const accentColors = ['#f97316', '#6366f1', '#006be6', '#14b8a6', '#22c55e', '#ec4899', '#6b7280']
const defaultAccent = '#f97316'
export {defaultAccent}
export const defaultFontSize = 14
const minFontSize = 12
const maxFontSize = 18

type Rgb = [number, number, number]

const hexToRgb = (hex: string): Rgb => {
    const value = hex.replace('#', '')
    const full = value.length === 3 ? value.split('').map(c => c + c).join('') : value
    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)) as Rgb
}

// 模拟 Element Plus 的 mix 算法：result = primary * (1 - weight) + mixRgb * weight
const mixColor = (primary: Rgb, mixRgb: Rgb, weight: number): string => {
    const channel = (i: number) => Math.round(primary[i] * (1 - weight) + mixRgb[i] * weight)
    return `#${[0, 1, 2].map(i => channel(i).toString(16).padStart(2, '0')).join('')}`
}

// 将强调色写入 Element Plus 的主色与派生色阶
const applyAccent = (theme: ResolvedTheme, hex: string) => {
    if (typeof document === 'undefined') return
    const color = /^#[0-9a-f]{6}$/i.test(hex) ? hex : defaultAccent
    const primary = hexToRgb(color)
    const root = document.documentElement
    // 浅色主题派生色向白色混合，暗黑主题向页面底色混合
    const mixBase: Rgb = theme === 'dark' ? [20, 20, 20] : [255, 255, 255]
    const darkBase: Rgb = theme === 'dark' ? [255, 255, 255] : [0, 0, 0]
    root.style.setProperty('--el-color-primary', color)
    root.style.setProperty('--el-color-primary-rgb', primary.join(', '))
    for (const level of [3, 5, 7, 8, 9]) {
        root.style.setProperty(`--el-color-primary-light-${level}`, mixColor(primary, mixBase, level * 0.1))
    }
    root.style.setProperty('--el-color-primary-dark-2', mixColor(primary, darkBase, 0.2))
}

const applyFontSize = (size: number) => {
    if (typeof document === 'undefined') return
    const clamped = Math.min(maxFontSize, Math.max(minFontSize, Math.round(size || defaultFontSize)))
    document.documentElement.style.setProperty('--app-font-scale', String(clamped / defaultFontSize))
}
// 获取当前系统主题（light / dark）
const getSystemTheme = (): ResolvedTheme => {
    // 在 SSR / Node 环境下没有 window 或 matchMedia
    // 为避免报错，默认返回 light
    if (typeof window === 'undefined' || !window.matchMedia) return 'light'
    // 使用 matchMedia 判断系统是否启用深色模式
    // true  -> dark
    // false -> light
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

// 将主题应用到页面上
const applyTheme = (theme: ResolvedTheme) => {
    // SSR 环境下 document 不存在，直接返回
    if (typeof document === 'undefined') return
    // 给 <html> 根节点设置 data-theme 属性
    // 例如：<html data-theme="dark">
    // 方便 CSS / Tailwind / Ant Design 根据主题做样式切换
    document.documentElement.dataset.theme = theme
}

// 定义主题 Store
export const useThemeStore = defineStore(
    // Store 的唯一 ID
    'theme',
    // 使用 setup 语法定义 Store
    () => {
        // 用户选择的主题偏好
        // 默认值为 system（跟随系统）
        const preference = ref<ThemePreference>('system')
        // 强调色与基准字号
        const accentColor = ref(defaultAccent)
        const fontSize = ref(defaultFontSize)
        // 当前系统主题（light / dark）
        // 初始化时立即获取一次
        const systemTheme = ref<ResolvedTheme>(getSystemTheme())
        // 计算最终生效的主题
        // 如果用户选择 system，则使用 systemTheme
        // 否则直接使用用户选择的主题
        const resolvedTheme = computed<ResolvedTheme>(() =>
            preference.value === 'system'
                ? systemTheme.value
                : preference.value
        )
        // 用于保存 matchMedia 返回的 MediaQueryList 实例
        // 方便在销毁时移除事件监听
        let mediaQuery: MediaQueryList | null = null
        // 系统主题发生变化时的回调函数
        const handleSystemChange = (event: MediaQueryListEvent) => {
            // event.matches 为 true 表示系统切换到了深色模式
            // false 表示切换到了浅色模式
            systemTheme.value = event.matches ? 'dark' : 'light'
        }
        // 监听系统主题变化
        // 让 system 偏好可以实时响应操作系统主题切换
        const watchSystemTheme = () => {
            // SSR / 低版本浏览器保护
            if (typeof window === 'undefined' || !window.matchMedia) return
            // 创建一个媒体查询对象，用于监听系统主题
            mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
            // 初始化 systemTheme，确保与当前系统主题一致
            systemTheme.value = mediaQuery.matches ? 'dark' : 'light'
            // 注册系统主题变化监听事件
            mediaQuery.addEventListener('change', handleSystemChange)
            // 当当前作用域销毁时，移除事件监听
            // 防止内存泄漏
            onScopeDispose(() =>
                mediaQuery?.removeEventListener('change', handleSystemChange)
            )
        }
        // 设置用户主题偏好
        const setPreference = (next: ThemePreference) => {
            // 更新用户选择的主题偏好
            preference.value = next
        }
        // 监听最终生效的主题
        // 一旦发生变化，立即应用到页面
        // immediate: true 表示初始化时立即执行一次
        watch(
            resolvedTheme,
            theme => applyTheme(theme),
            {immediate: true}
        )
        // 主题或强调色变化时同步 Element Plus 的主色色阶
        watch(
            [resolvedTheme, accentColor],
            ([theme, accent]) => {
                applyAccent(theme, accent)
                log.info('Accent applied', {theme, accentColor: accent})
            },
            {immediate: true}
        )
        // 字号变化时同步全局字体缩放
        watch(
            fontSize,
            size => {
                applyFontSize(size)
                log.info('Font size changed', {fontSize: size})
            },
            {immediate: true}
        )
        // 同步主题偏好给主进程：启动画面据此适配深浅，并持久化给下次启动
        watch(
            preference,
            pref => {
                log.info('Theme preference changed', {preference: pref})
                if (typeof window === 'undefined' || !window.ipcRenderer) return
                window.ipcRenderer.send('app:theme', pref)
            },
            {immediate: true}
        )
        // 启动系统主题监听
        watchSystemTheme()
        // 向外暴露 Store 的状态和方法
        return {
            // 当前主题偏好（light / dark / system）
            preference,
            // 强调色（十六进制颜色值）
            accentColor,
            // 基准字号（px）
            fontSize,
            // 当前实际生效的主题（light / dark）
            resolvedTheme,
            // 修改主题偏好的方法
            setPreference
        }
    },
    // Pinia 持久化配置
    {
        persist: {
            // localStorage 中使用的 key
            key: 'theme-store',
            // 使用 localStorage 进行持久化
            storage: localStorage
        }
    }
)
