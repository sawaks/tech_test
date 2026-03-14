import { createServer } from 'http'
import { WebSocketServer, WebSocket } from 'ws'
import Redis from 'ioredis'

const redisClient = new Redis({
  host: 'localhost', // Replace with your Redis server address
  port: 6379,
})
// add second one
const redisPublisher = new Redis({
  host: 'localhost',
  port: 6379,
})

const server = createServer()

const wss = new WebSocketServer({ server })

wss.on('connection', (ws: WebSocket) => {
  console.log('Client connected')
  redisPublisher.publish('client_status', JSON.stringify({ connected: true }))

  ws.on('message', (data: string) => {
    console.log('received: %s', data);
    try {
      const { flight_path } = JSON.parse(data)
      if (flight_path) {
        console.log(`Received flight_path update: ${flight_path}`)
        redisPublisher.publish('flight_path', JSON.stringify({ flight_path }))
      }
    } catch (err) {
      console.error('Failed to process message:', err)
    }
  })

  ws.on('close', () => {
    console.log('Client disconnected')
    if (wss.clients.size === 0) {
      redisPublisher.publish('client_status', JSON.stringify({ connected: false }))
    }
  })
})

redisClient.subscribe('drone_coordinates', (err) => {
  if (err) {
    console.error('Failed to subscribe:', err)
    return
  }
  console.log('Subscribed to channel: drone_coordinates')
})

redisClient.on('message', (channel: string, message: string) => {
  console.log(`Received message from ${channel}: ${message}`)

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message)
    }
  })
})

server.on('request', (req, res) => {
  res.writeHead(404)
  res.end()
})

server.listen(8080, () => {
  console.log('Server started on port 8080')
})