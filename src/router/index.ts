import {
    createRouter,            // 创建路由实例
    createWebHashHistory,    // 使用 hash 模式（兼容 file://）
} from 'vue-router'
import {unref} from 'vue' // 从 ref 中取值，避免 .value
import {routes} from './routes' // 静态路由表
import {useUserStore} from '../stores/user' // 权限与登录态来源
import i18n from '../i18n'
import {createLogger} from '../utils/logger'

const log = createLogger('router')

const router = createRouter({
    history: createWebHashHistory(), // 哈希路由，适配 file:// 或本地
    routes,
    scrollBehavior(_to, _from, savedPosition) { // 滚动行为
        if (savedPosition) return savedPosition // 浏览器返回时保持位置
        return {left: 0, top: 0} // 默认回顶部
    },
})

router.beforeEach((to) => {
    const titleKey = typeof to.meta?.title === 'string' ? to.meta.title : ''
    document.title = titleKey ? i18n.global.t(titleKey) : '' // 设置标题

    const userStore = useUserStore() // 读取登录/权限
    const requiresAuth = to.meta?.requiresAuth // 是否需要登录
    const requiredPermissions = [ // 收集权限要求
        ...(typeof to.meta?.permission === 'string' ? [to.meta.permission] : []),
        ...(Array.isArray(to.meta?.permissions)
            ? to.meta.permissions.filter((code): code is string => typeof code === 'string')
            : []),
    ]
    const token = unref(userStore.token) // 当前 token

    if (requiresAuth && !token) { // 需要登录但无 token
        log.warn('Route requires login, redirecting to home', {path: to.fullPath})
        return {name: 'home'}
    }

    if (requiredPermissions.length) { // 权限校验
        const allowed = requiredPermissions.every(code => userStore.hasPermission(code))
        if (!allowed) {
            log.warn('Route permission denied, redirecting to home', {path: to.fullPath, requiredPermissions})
            return {name: 'home'}
        }
    }
})

export default router
