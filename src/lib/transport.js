// Транспорт поверх MQTT (WebSocket). Работает и в браузере, и в Electron.
// Имена в топиках — только хэши, содержимое шифруется ключом комнаты.

import { randomId } from './crypto.js'

export const BROKERS = [
  { id: 'hivemq', label: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { id: 'emqx', label: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { id: 'mosquitto', label: 'Mosquitto', url: 'wss://test.mosquitto.org:8081/mqtt' },
]

const decoder = new TextDecoder()

export class MqttTransport {
  constructor({ onPayload, onStatus, brokers }) {
    this.brokers = brokers && brokers.length ? brokers : BROKERS
    this.onPayload = onPayload
    this.onStatus = onStatus
    this.client = null
    this.status = 'idle'
    this.broker = null
    this.topics = new Set()
    this.pending = []
    this.brokerIndex = 0
    this.closedByUser = false
    this.retryTimer = null
    this.clientId = `byazen_${randomId(14)}`
  }

  setStatus(status, detail) {
    this.status = status
    this.onStatus?.({ status, broker: this.broker, detail })
  }

  /** Подключение с перебором брокеров. */
  async connect() {
    this.closedByUser = false
    const mqtt = (await import('mqtt')).default
    this.mqtt = mqtt
    this.tryNextBroker()
  }

  tryNextBroker() {
    if (this.closedByUser) return
    const target = this.brokers[this.brokerIndex % this.brokers.length]
    this.brokerIndex += 1
    this.setStatus('connecting')
    const url = target.url
    let client
    try {
      client = this.mqtt.connect(url, {
        clientId: this.clientId,
        clean: true,
        reconnectPeriod: 4000,
        connectTimeout: 12000,
        keepalive: 30,
        protocolVersion: 4,
        queueQoSZero: true,
      })
    } catch (error) {
      this.scheduleRetry()
      return
    }
    this.client = client
    this.broker = target
    let settled = false

    const failover = (reason) => {
      if (settled) return
      settled = true
      try {
        client.end(true)
      } catch {}
      if (this.client === client) this.client = null
      this.setStatus('offline', reason)
      this.scheduleRetry()
    }

    client.on('connect', () => {
      settled = true
      this.setStatus('online')
      for (const topic of this.topics) client.subscribe(topic, { qos: 0 }, () => {})
      const queue = this.pending.splice(0)
      for (const item of queue) this.publish(item.topic, item.payload, item.opts)
    })
    client.on('message', (topic, payload) => {
      this.onPayload?.(topic, decoder.decode(payload))
    })
    client.on('error', () => {})
    client.on('close', () => {
      if (this.client !== client) return
      this.setStatus('offline')
      // Если соединения ещё не было — переключаемся на следующий брокер.
      if (!settled) failover('unreachable')
    })
    client.on('offline', () => {
      if (this.client === client) this.setStatus('offline')
    })
  }

  scheduleRetry() {
    if (this.closedByUser || this.retryTimer) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.client || !this.client.connected) this.tryNextBroker()
    }, 2500)
  }

  subscribe(topic) {
    if (this.topics.has(topic)) return
    this.topics.add(topic)
    this.client?.subscribe(topic, { qos: 0 }, () => {})
  }

  subscribeMany(list) {
    for (const topic of list) this.subscribe(topic)
  }

  unsubscribe(topic) {
    this.topics.delete(topic)
    try {
      this.client?.unsubscribe(topic, () => {})
    } catch {}
  }

  publish(topic, payload, opts = {}) {
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload)
    if (!this.client || !this.client.connected) {
      this.pending.push({ topic, payload: message, opts })
      if (this.pending.length > 120) this.pending.splice(0, this.pending.length - 120)
      return false
    }
    try {
      this.client.publish(topic, message, { qos: 0, retain: Boolean(opts.retain) }, () => {})
      return true
    } catch {
      return false
    }
  }

  /** Досылаем зашифрованные сообщения, которые не ушли из-за обрыва. */
  flush() {
    const queue = this.pending.splice(0)
    for (const item of queue) this.publish(item.topic, item.payload, item.opts)
  }

  disconnect() {
    this.closedByUser = true
    clearTimeout(this.retryTimer)
    this.retryTimer = null
    try {
      this.client?.end(true)
    } catch {}
    this.client = null
    this.setStatus('idle')
  }
}
