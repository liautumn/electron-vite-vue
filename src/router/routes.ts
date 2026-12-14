import {RouterView, type RouteRecordRaw} from 'vue-router'
import HomeView from '../views/HomeView.vue'
import MqttDemoView from '../views/MqttDemoView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import Rs232TcpView from '../views/Rs232TcpView.vue'
import SqliteDemoView from '../views/SqliteDemoView.vue'

export const routes: RouteRecordRaw[] = [
    {
        path: '/',
        name: 'home',
        component: HomeView,
        alias: '/home',
        meta: {
            title: '首页',
            keepAlive: true,
            permission: 'app:home:view',
        },
    },
    {
        path: '/demos',
        name: 'demos',
        component: RouterView,
        meta: {
            title: '示例合集',
            requiresAuth: false,
            permission: 'app:demos:view',
        },
        children: [
            {
                path: '',
                name: 'demos-redirect',
                redirect: '/demos/rs232-tcp-demo',
            },
            {
                path: 'rs232-tcp-demo',
                name: 'rs232-tcp-demo',
                component: Rs232TcpView,
                alias: '/rs232-tcp-demo',
                meta: {
                    title: 'RS232/TCP 通讯',
                    permission: 'app:demos:rs232-tcp',
                },
            },
            {
                path: 'mqtt-demo',
                name: 'mqtt-demo',
                component: MqttDemoView,
                alias: '/mqtt-demo',
                meta: {
                    title: 'MQTT Demo',
                    permission: 'app:demos:mqtt',
                },
            },
            {
                path: 'sqlite-demo',
                name: 'sqlite-demo',
                component: SqliteDemoView,
                alias: '/sqlite-demo',
                meta: {
                    title: 'SQLite CRUD Demo',
                    permission: 'app:demos:sqlite',
                },
            },
        ],
    },
    {
        path: '/:pathMatch(.*)*',
        name: 'not-found',
        component: NotFoundView,
        meta: {
            title: '页面不存在',
            layout: 'blank',
        },
    },
]
