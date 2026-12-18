import {RouterView, type RouteRecordRaw} from 'vue-router'
import HomeView from '../views/HomeView.vue'
import MqttDemoView from '../views/MqttDemoView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import SerialTcpView from '../views/SerialTcpView.vue'
import SqliteDemoView from '../views/SqliteDemoView.vue'
import WebSocketDemoView from '../views/WebSocketDemoView.vue'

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
                redirect: '/demos/serial-tcp-demo',
            },
            {
                path: 'serial-tcp-demo',
                name: 'serial-tcp-demo',
                component: SerialTcpView,
                alias: '/serial-tcp-demo',
                meta: {
                    title: '串口/TCP 通信',
                    permission: 'app:demos:serial-tcp',
                },
            },
            {
                path: 'websocket-demo',
                name: 'websocket-demo',
                component: WebSocketDemoView,
                alias: '/websocket-demo',
                meta: {
                    title: 'WebSocket Demo',
                    permission: 'app:demos:websocket',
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
                    title: 'SQLite Demo',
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
