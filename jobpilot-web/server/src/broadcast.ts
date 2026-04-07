import type WebSocket from 'ws'

let wsClients: Set<WebSocket> = new Set()

export function setClients(clients: Set<WebSocket>): void {
  wsClients = clients
}

export function broadcast(event: string, data: unknown): void {
  const msg = JSON.stringify({ event, data })
  for (const client of wsClients) {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(msg)
    }
  }
}
