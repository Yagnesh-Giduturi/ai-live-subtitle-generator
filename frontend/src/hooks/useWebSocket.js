import { useCallback, useEffect, useRef, useState } from 'react'
import { connectAudioSocket } from '../services/websocket.js'

const MAX_QUEUED_MESSAGES = 8
const MAX_BUFFERED_BYTES = 1024 * 1024

export function useWebSocket(onEvent) {
  const callback = useRef(onEvent)
  const socket = useRef(null), wanted = useRef(false), retryTimer = useRef(null)
  const retryCount = useRef(0), queue = useRef([]), waiters = useRef([]), connectTimer = useRef(null)
  const [state, setState] = useState('disconnected')
  callback.current = onEvent

  const settleWaiters = useCallback((error, ws) => {
    clearTimeout(connectTimer.current)
    const pending = waiters.current.splice(0)
    pending.forEach(({ resolve, reject }) => error ? reject(error) : resolve(ws))
  }, [])

  const flush = useCallback(ws => {
    while (queue.current.length && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < MAX_BUFFERED_BYTES) {
      const message = queue.current.shift()
      try { ws.send(message) } catch { queue.current.unshift(message); break }
    }
  }, [])

  const openSocket = useCallback(() => {
    if (!wanted.current) return
    if (socket.current?.readyState === WebSocket.OPEN || socket.current?.readyState === WebSocket.CONNECTING) return
    setState('connecting')
    let ready = false
    const ws = connectAudioSocket(event => {
      if (event.type === 'ready') {
        ready = true
        retryCount.current = 0
        setState('connected')
        flush(ws)
        settleWaiters(null, ws)
      }
      callback.current(event)
    })
    socket.current = ws
    ws.onopen = () => {}
    ws.onerror = () => {
      setState('error')
      const healthUrl = ws.url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/ws\/audio$/, '/health')
      settleWaiters(new Error(`Unable to connect to ${ws.url}. Confirm the backend is running and check ${healthUrl}.`))
    }
    ws.onclose = () => {
      if (socket.current === ws) socket.current = null
      setState('disconnected')
      if (!ready) settleWaiters(new Error(`Unable to connect to ${ws.url}.`))
      if (!wanted.current) return
      const delay = Math.min(10000, 500 * (2 ** Math.min(retryCount.current++, 5)))
      retryTimer.current = setTimeout(openSocket, delay)
    }
  }, [flush, settleWaiters])

  useEffect(() => () => {
    wanted.current = false
    clearTimeout(retryTimer.current)
    settleWaiters(new Error('Connection closed.'))
    socket.current?.close()
  }, [settleWaiters])

  const connect = useCallback(() => {
    wanted.current = true
    if (socket.current?.readyState === WebSocket.OPEN) return Promise.resolve(socket.current)
    const promise = new Promise((resolve, reject) => waiters.current.push({ resolve, reject }))
    clearTimeout(connectTimer.current)
    connectTimer.current = setTimeout(() => {
      settleWaiters(new Error('The transcription server did not become ready in time.'))
      socket.current?.close()
    }, 12000)
    openSocket()
    return promise
  }, [openSocket, settleWaiters])

  const send = useCallback(message => {
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < MAX_BUFFERED_BYTES) {
      try { ws.send(message); return } catch { /* queue the message below and reconnect */ }
    }
    if (typeof message !== 'string') {
      if (queue.current.length >= MAX_QUEUED_MESSAGES) {
        queue.current.shift()
        callback.current({ type: 'warning', message: 'Connection is slow; the oldest buffered audio packet was dropped.' })
      }
      queue.current.push(message)
    } else if (queue.current.length < MAX_QUEUED_MESSAGES) queue.current.push(message)
  }, [])

  const close = useCallback(() => {
    wanted.current = false
    clearTimeout(retryTimer.current)
    settleWaiters(new Error('Connection closed.'))
    socket.current?.close(); socket.current = null; setState('disconnected')
  }, [settleWaiters])

  return { state, connect, send, close }
}
