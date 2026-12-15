export type MenuItem = {
  routeName: string
  label: string
  children?: MenuItem[]
}

export const menuItems: MenuItem[] = [
  {
    routeName: 'home',
    label: '首页',
  },
  {
    routeName: 'demos',
    label: '示例合集',
    children: [
      {routeName: 'rs232-tcp-demo', label: '串口/TCP 通信'},
      {routeName: 'mqtt-demo', label: 'MQTT Demo'},
      {routeName: 'sqlite-demo', label: 'SQLite CRUD Demo'},
    ],
  },
]
