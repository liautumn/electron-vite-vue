import axios, {AxiosError, AxiosInstance} from 'axios'
import type {ApiResponse} from "../types/api";
import {useUserStore} from '../stores/user'
import i18n from '../i18n'
import {createLogger} from './logger'

const log = createLogger('request')

const request = axios.create({
    baseURL: import.meta.env.VITE_API_BASE,
    timeout: 10000,
})

/**
 * 请求拦截：自动带 token
 */
request.interceptors.request.use((config) => {
    const userStore = useUserStore()

    if (userStore.token) {
        config.headers.Authorization = `Bearer ${userStore.token}`
    }

    return config
})

/**
 * 响应拦截：统一解包
 */
request.interceptors.response.use(
    (response) => {
        const res = response.data as ApiResponse

        if (res.code !== 200) {
            log.warn('Request failed with business error', {url: response.config.url, code: res.code, message: res.msg})
            return Promise.reject(new Error(res.msg || i18n.global.t('common.requestFailed')))
        }

        // 直接返回后端 data
        return res.data
    },
    (error: AxiosError) => {
        const offline = !navigator.onLine
        log.error('Request failed', {
            url: error.config?.url,
            method: error.config?.method,
            status: error.response?.status,
            code: error.code,
            offline,
            message: error.message,
        })
        return Promise.reject(error)
    }
)

export default request
