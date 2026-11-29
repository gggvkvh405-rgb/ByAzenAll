// Локальный MQTT-брокер для разработки и автотестов (в приложение не входит).
import http from 'node:http'
import { createRequire } from 'node:module'
import { WebSocketServer } from 'ws'

const require = createRequire(import.meta.url)
const aedes = require('aedes')

const PORT = Number(process.env.PORT || 8883)
const broker = aedes()
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain' })
  res.end('ByAzen MQTT relay (dev)\n')
})

const wss = new WebSocketServer({ server, path: '/mqtt' })
wss.on('connection', (socket) => {
  const duplex = {
    write: (chunk, encoding, cb) => socket.send(chunk, cb),
    end: () => socket.close(),
    destroy: () => socket.terminate(),
    on: (event, handler) => socket.on(event === 'error' ? 'error' : event, handler),
    removeListener: (event, handler) => socket.off(event, handler),
  }
  broker.handle(duplex, {})
  socket.on('message', (data) => {
    duplex.emit?.('data', data)
  })
})

broker.on('client', (client) => console.log(`[broker] + ${client.id}`))
broker.on('clientDisconnect', (client) => console.log(`[broker] - ${client.id}`))

server.listen(PORT, '0.0.0.0', () => console.log(`[broker] ws://0.0.0.0:${PORT}/mqtt`))
