export function connectAudioSocket(onEvent) {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  const host = import.meta.env.DEV ? '127.0.0.1' : location.hostname
  const url = import.meta.env.VITE_WS_URL || `${scheme}://${host}:8000/ws/audio`
  const socket = new WebSocket(url)
  socket.binaryType = 'arraybuffer'
  socket.onmessage = event => { try { onEvent(JSON.parse(event.data)) } catch { /* ignore malformed server event */ } }
  return socket
}

