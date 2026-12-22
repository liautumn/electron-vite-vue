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
            title: 'menu.home',
            keepAlive: true,
            permission: 'app:home:view',
        },
    },
    {
        path: '/demos',
        name: 'demos',
        component: RouterView,
        meta: {
            title: 'menu.demos',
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
                    title: 'menu.serialTcp',
                    permission: 'app:demos:serial-tcp',
                },
            },
            {
                path: 'websocket-demo',
                name: 'websocket-demo',
                component: WebSocketDemoView,
                alias: '/websocket-demo',
                meta: {
                    title: 'menu.websocket',
                    permission: 'app:demos:websocket',
                },
            },
            {
                path: 'mqtt-demo',
                name: 'mqtt-demo',
                component: MqttDemoView,
                alias: '/mqtt-demo',
                meta: {
                    title: 'menu.mqtt',
                    permission: 'app:demos:mqtt',
                },
            },
            {
                path: 'sqlite-demo',
                name: 'sqlite-demo',
                component: SqliteDemoView,
                alias: '/sqlite-demo',
                meta: {
                    title: 'menu.sqlite',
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
            title: 'notFound.title',
            layout: 'blank',
        },
    },
]
