export const serialTcpMessages = {
  zh: {
    protocol: {
      serial: '串口',
      tcp: 'TCP'
    },
    connection: {
      title: '连接方式',
      ariaLabel: '连接方式',
      protocol: '协议',
      serialPort: '串口',
      selectPort: '选择串口',
      selectPortOption: '请选择串口',
      baudRate: '波特率',
      dataBits: '数据位',
      parity: '校验位',
      stopBits: '停止位',
      flowControl: '流控',
      tcpHost: 'TCP 地址',
      port: '端口',
      connect: '连接',
      disconnect: '断开',
      refreshPorts: '刷新串口',
      connected: '已连接',
      disconnected: '未连接',
      parityOptions: {
        none: '无',
        even: '偶校验',
        odd: '奇校验'
      },
      flowControlOptions: {
        none: '无',
        hardware: '硬件'
      }
    },
    send: {
      title: '发送',
      contentLabel: '发送内容',
      placeholderText: '输入要发送的数据',
      placeholderHex: '输入 HEX，例如 AA 01 02',
      hexSend: 'HEX 发送',
      lineEnding: '行结束符',
      lineEndingNone: '无',
      autoSend: '自动发送',
      send: '发送',
      clear: '清空',
      history: '发送历史'
    },
    receive: {
      title: '接收',
      displayFormat: '显示格式',
      autoScroll: '自动滚动',
      clearLog: '清空日志',
      logLabel: '收发日志',
      displayFormatOptions: {
        text: '文本',
        hex: '十六进制',
        both: '文本+十六进制'
      }
    },
    common: {
      text: '文本'
    },
    stats: {
      sent: '已发送：{bytes} 字节',
      received: '已接收：{bytes} 字节',
      duration: '连接时间：{duration}',
      rate: '数据速率：{rate} B/s'
    },
    history: {
      empty: '暂无发送历史',
      clear: '清空历史',
      close: '关闭'
    },
    log: {
      refreshSuccess: '串口列表刷新成功',
      refreshFailed: '获取串口失败: {error}',
      selectPort: '请选择串口',
      tcpAddressRequired: '请填写 TCP 地址与端口',
      invalidHex: '发送内容不是有效的 HEX',
      notConnected: '{mode} 未连接',
      sendFailed: '{mode} 发送失败',
      tx: '{mode} TX: {data}',
      rx: '{source} RX: {data}',
      connected: '{source} 已连接',
      disconnected: '{source} 已断开',
      error: '{source} 错误: {error}'
    }
  },
  en: {
    protocol: {
      serial: 'Serial',
      tcp: 'TCP'
    },
    connection: {
      title: 'Connection',
      ariaLabel: 'Connection Type',
      protocol: 'Protocol',
      serialPort: 'Serial Port',
      selectPort: 'Select serial port',
      selectPortOption: 'Please select a serial port',
      baudRate: 'Baud Rate',
      dataBits: 'Data Bits',
      parity: 'Parity',
      stopBits: 'Stop Bits',
      flowControl: 'Flow Control',
      tcpHost: 'TCP Address',
      port: 'Port',
      connect: 'Connect',
      disconnect: 'Disconnect',
      refreshPorts: 'Refresh Ports',
      connected: 'Connected',
      disconnected: 'Disconnected',
      parityOptions: {
        none: 'None',
        even: 'Even',
        odd: 'Odd'
      },
      flowControlOptions: {
        none: 'None',
        hardware: 'Hardware'
      }
    },
    send: {
      title: 'Send',
      contentLabel: 'Message',
      placeholderText: 'Enter data to send',
      placeholderHex: 'Enter HEX, e.g. AA 01 02',
      hexSend: 'HEX Send',
      lineEnding: 'Line Ending',
      lineEndingNone: 'None',
      autoSend: 'Auto Send',
      send: 'Send',
      clear: 'Clear',
      history: 'Send History'
    },
    receive: {
      title: 'Receive',
      displayFormat: 'Display Format',
      autoScroll: 'Auto Scroll',
      clearLog: 'Clear Log',
      logLabel: 'TX/RX Log',
      displayFormatOptions: {
        text: 'Text',
        hex: 'Hex',
        both: 'Text + Hex'
      }
    },
    common: {
      text: 'Text'
    },
    stats: {
      sent: 'Sent: {bytes} bytes',
      received: 'Received: {bytes} bytes',
      duration: 'Duration: {duration}',
      rate: 'Data Rate: {rate} B/s'
    },
    history: {
      empty: 'No send history',
      clear: 'Clear History',
      close: 'Close'
    },
    log: {
      refreshSuccess: 'Serial port list refreshed',
      refreshFailed: 'Failed to get serial ports: {error}',
      selectPort: 'Please select a serial port',
      tcpAddressRequired: 'Please enter TCP address and port',
      invalidHex: 'Content is not valid HEX',
      notConnected: '{mode} is not connected',
      sendFailed: '{mode} failed to send',
      tx: '{mode} TX: {data}',
      rx: '{source} RX: {data}',
      connected: '{source} connected',
      disconnected: '{source} disconnected',
      error: '{source} error: {error}'
    }
  }
} as const
