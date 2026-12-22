export const mqttMessages = {
  zh: {
    connection: {
      title: 'Broker 配置',
      clientIdPlaceholder: '客户端 ID',
      reconnectPeriod: '重连间隔 (ms)',
      username: '用户名',
      password: '密码',
      optional: '可选',
      connect: '连接',
      disconnect: '断开'
    },
    publish: {
      title: '发布',
      topicPlaceholder: '发布 Topic',
      payloadPlaceholder: '消息内容',
      submit: '发布'
    },
    subscribe: {
      title: '订阅',
      topicPlaceholder: '订阅 Topic',
      subscribe: '订阅',
      unsubscribe: '取消订阅'
    },
    messages: {
      title: '消息记录',
      clear: '清空消息',
      empty: '暂无消息',
      send: '发送',
      receive: '接收'
    },
    log: {
      title: '运行日志',
      clear: '清空日志',
      empty: '连接、订阅、发布、接收日志',
      ready: 'MQTT Demo 已就绪。',
      brokerUrlRequired: '请填写 Broker URL',
      connecting: '开始连接 Broker: {url}',
      connectRequestFailed: '连接请求失败: {error}',
      disconnectRequested: '已发送断开请求',
      disconnectFailed: '断开失败: {error}',
      connected: 'MQTT 已连接',
      reconnecting: 'MQTT 重连中',
      offline: 'MQTT 已离线',
      closed: 'MQTT 连接已关闭',
      error: 'MQTT 错误: {message}',
      subscribeTopicRequired: '请填写订阅 Topic',
      subscribeSuccess: '订阅成功: {summary}',
      subscribeFailed: '订阅失败: {error}',
      unsubscribeTopicRequired: '请填写取消订阅 Topic',
      unsubscribeSuccess: '取消订阅成功: {topic}',
      unsubscribeFailed: '取消订阅失败: {error}',
      publishTopicRequired: '请填写发布 Topic',
      publishSuccess: '发布成功: {topic} -> {payload}',
      publishFailed: '发布失败: {error}',
      messageReceived: '收到消息: {topic} -> {payload}'
    },
    status: {
      connecting: '连接中',
      connected: '已连接',
      reconnecting: '重连中',
      offline: '离线',
      disconnected: '未连接'
    }
  },
  en: {
    connection: {
      title: 'Broker Configuration',
      clientIdPlaceholder: 'Client ID',
      reconnectPeriod: 'Reconnect Interval (ms)',
      username: 'Username',
      password: 'Password',
      optional: 'Optional',
      connect: 'Connect',
      disconnect: 'Disconnect'
    },
    publish: {
      title: 'Publish',
      topicPlaceholder: 'Publish Topic',
      payloadPlaceholder: 'Message Payload',
      submit: 'Publish'
    },
    subscribe: {
      title: 'Subscribe',
      topicPlaceholder: 'Subscribe Topic',
      subscribe: 'Subscribe',
      unsubscribe: 'Unsubscribe'
    },
    messages: {
      title: 'Message History',
      clear: 'Clear Messages',
      empty: 'No messages yet',
      send: 'Sent',
      receive: 'Received'
    },
    log: {
      title: 'Runtime Log',
      clear: 'Clear Log',
      empty: 'Connection, subscribe, publish, and receive logs',
      ready: 'MQTT Demo ready.',
      brokerUrlRequired: 'Please enter the Broker URL',
      connecting: 'Connecting to Broker: {url}',
      connectRequestFailed: 'Connection request failed: {error}',
      disconnectRequested: 'Disconnect requested',
      disconnectFailed: 'Disconnect failed: {error}',
      connected: 'MQTT connected',
      reconnecting: 'MQTT reconnecting',
      offline: 'MQTT offline',
      closed: 'MQTT connection closed',
      error: 'MQTT error: {message}',
      subscribeTopicRequired: 'Please enter a Subscribe Topic',
      subscribeSuccess: 'Subscribed: {summary}',
      subscribeFailed: 'Subscribe failed: {error}',
      unsubscribeTopicRequired: 'Please enter an Unsubscribe Topic',
      unsubscribeSuccess: 'Unsubscribed: {topic}',
      unsubscribeFailed: 'Unsubscribe failed: {error}',
      publishTopicRequired: 'Please enter a Publish Topic',
      publishSuccess: 'Published: {topic} -> {payload}',
      publishFailed: 'Publish failed: {error}',
      messageReceived: 'Message received: {topic} -> {payload}'
    },
    status: {
      connecting: 'Connecting',
      connected: 'Connected',
      reconnecting: 'Reconnecting',
      offline: 'Offline',
      disconnected: 'Disconnected'
    }
  }
} as const
