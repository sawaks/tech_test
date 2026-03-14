import Redis from 'ioredis'
import { random } from 'lodash'

type Location = {
  latitude: number
  longitude: number
}

class DroneSimulator {
  private redisClient: Redis
  // separate client for subscribing (original one pub/sub on same Redis client)
  private redisSubscriber: Redis
  private readonly channelName: string = 'drone_coordinates'
  private currentLocation: Location
  // the status of client  
  private hasActiveClients: boolean = false

  private readonly routes: Record<string, Location> = {
    // Tokyo Shinjuku
    route_A: { latitude: 35.6762, longitude: 139.6503 },
    // Tokyo Asakusa 
    route_B: { latitude: 35.7101, longitude: 139.8107 },
    // Tokyo Shibuya
    route_C: { latitude: 35.6585, longitude: 139.7454 },
    // Tokyo Harajuku
    route_D: { latitude: 35.6702, longitude: 139.7026 },
  }

  constructor(redisUrl: string) {
    this.redisClient = new Redis(redisUrl)
    this.redisSubscriber = new Redis(redisUrl)
    this.currentLocation = {
      latitude: -33.9 + random(-0.1, 0.1, true),
      longitude: 151.1 + random(-0.1, 0.1, true),
    }
    this.listenForUpdates()
  }

  public startPublishing() {
    setInterval(async () => {
      if (!this.hasActiveClients) return

      this.simulateDroneCoordinates()
      const coordinatesJson = JSON.stringify(this.currentLocation)
      try {
        await this.redisClient.publish(this.channelName, coordinatesJson)
      } catch (err) {
        console.error('Error publishing drone coordinates:', err)
      }
    }, 1000)
  }

  private simulateDroneCoordinates() {
    this.currentLocation.latitude += 0.001 * random(-1, 1)
    this.currentLocation.longitude += 0.001 * random(-1, 1)
  }

  private listenForUpdates() {
    this.redisSubscriber.subscribe('flight_path', 'client_status', (err) => {
      if (err) console.error('Failed to subscribe:', err)
    })

    this.redisSubscriber.on('message', (channel: string, message: string) => {
      if (channel === 'flight_path') {
        const { flight_path } = JSON.parse(message)
        console.log(`Flight path updated: ${flight_path}`)
        this.currentLocation = this.routes[flight_path] ?? {
          latitude: -33.9 + random(-0.5, 0.5, true),
          longitude: 151.1 + random(-0.5, 0.5, true),
        }
      }

      if (channel === 'client_status') {
        const { connected } = JSON.parse(message)
        this.hasActiveClients = connected
        console.log(`Active clients: ${connected}`)
      }
    })
  }
}

const droneSimulator = new DroneSimulator('redis://localhost:6379')
droneSimulator.startPublishing()
console.log('Drone publisher started')