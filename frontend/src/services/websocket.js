export function connectAudioSocket(onEvent) {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  const defaultUrl = import.meta.env.DEV
    ? `ws://${location.hostname}:8000/ws/audio`
    : `${scheme}://${location.host}/ws/audio`
  const url = import.meta.env.VITE_WS_URL || defaultUrl
  const socket = new WebSocket(url)
  socket.binaryType = 'arraybuffer'
  socket.onmessage = event => { try { onEvent(JSON.parse(event.data)) } catch { /* ignore malformed server event */ } }
  return socket
}

