import {defineStore} from 'pinia'
import {ref} from 'vue'
import {createLogger} from '../utils/logger'

const log = createLogger('sidebar')

export const useSidebarStore = defineStore(
    'sidebar',
    () => {
        const collapsed = ref(false)
        const toggleCollapsed = () => {
            collapsed.value = !collapsed.value
            log.info('Sidebar toggled', {collapsed: collapsed.value})
        }
        return {
            collapsed,
            toggleCollapsed
        }
    },
    {
        persist: {
            key: 'sidebar-store',
            storage: localStorage
        }
    }
)
