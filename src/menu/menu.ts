import type {Component} from 'vue'
import {ChatDotRound, Coin, Collection, Connection, House, Promotion} from '@element-plus/icons-vue'

export type MenuItem = {
  routeName: string
  labelKey: string
  icon: Component
  children?: MenuItem[]
}

export const menuItems: MenuItem[] = [
  {
    routeName: 'home',
    labelKey: 'menu.home',
    icon: House,
  },
  {
    routeName: 'demos',
    labelKey: 'menu.demos',
    icon: Collection,
    children: [
      {routeName: 'serial-tcp-demo', labelKey: 'menu.serialTcp', icon: Connection},
      {routeName: 'websocket-demo', labelKey: 'menu.websocket', icon: ChatDotRound},
      {routeName: 'mqtt-demo', labelKey: 'menu.mqtt', icon: Promotion},
      {routeName: 'sqlite-demo', labelKey: 'menu.sqlite', icon: Coin},
    ],
  },
]
