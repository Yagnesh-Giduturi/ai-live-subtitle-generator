import { useCallback, useEffect, useRef, useState } from 'react'
import { listMediaDevices } from '../services/mediaService.js'
import { packAudioPacket, resampleLinear } from '../utils/audioUtils.js'

function getSpeechRecognition() {
  return typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function useMicrophone({ send, connect, close = () => {}, onError = () => {}, onCaption = () => {}, onPartial = () => {} }) {
  const [microphones, setMicrophones] = useState([])
  const [micId, setMicId] = useState('')
  const [status, setStatus] = useState('idle')
  const [mode, setMode] = useState('server')
  const [level, setLevel] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const stream = useRef(null), context = useRef(null), processor = useRef(null)
  const speechRecognition = useRef(null), speechRestartTimer = useRef(null)
  const sequence = useRef(0), offset = useRef(0), stash = useRef(new Float32Array(0))
  const flushResolver = useRef(null)
  const statusRef = useRef('idle'), modeRef = useRef('server'), elapsedBase = useRef(0), captureStartedAt = useRef(0)
  const lastCaptionEnd = useRef(0)

  const loadDevices = useCallback(async () => {
    const devices = await listMediaDevices()
    setMicrophones(devices.microphones)
    setMicId(current => current || devices.microphones[0]?.deviceId || '')
  }, [])
  useEffect(() => { loadDevices() }, [loadDevices])

  const release = useCallback(async () => {
    processor.current?.disconnect()
    if (context.current && context.current.state !== 'closed') await context.current.close()
    stream.current?.getTracks().forEach(track => track.stop())
    processor.current = null; context.current = null; stream.current = null
    setLevel(0)
  }, [])
  useEffect(() => () => {
    clearTimeout(speechRestartTimer.current)
    speechRecognition.current = null
    processor.current?.disconnect()
    if (context.current && context.current.state !== 'closed') void context.current.close()
    stream.current?.getTracks().forEach(track => track.stop())
  }, [])

  useEffect(() => {
    if (status !== 'listening') { setElapsed(elapsedBase.current); return undefined }
    captureStartedAt.current = Date.now()
    const timer = setInterval(() => setElapsed(elapsedBase.current + Math.floor((Date.now() - captureStartedAt.current) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [status])

  const startBrowserRecognition = useCallback(() => {
    const SpeechRecognition = getSpeechRecognition()
    if (!SpeechRecognition) {
      throw new Error('The transcription server is unavailable and this browser does not support live speech captions. Open this page in Chrome or Edge, or restore the transcription server.')
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    speechRecognition.current = recognition
    modeRef.current = 'browser'; setMode('browser')
    statusRef.current = 'listening'; setStatus('listening')
    recognition.onresult = event => {
      let interim = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const text = result[0]?.transcript?.trim()
        if (!text) continue
        if (result.isFinal) {
          const end = elapsedBase.current + Math.max(0, Math.floor((Date.now() - captureStartedAt.current) / 1000))
          const start = Math.min(lastCaptionEnd.current, end)
          onCaption({
            id: `browser-${Date.now()}-${index}`, start, end: Math.max(start, end), text,
            language: 'en', is_final: true, confidence: Number.isFinite(result[0].confidence) ? result[0].confidence : null,
          })
          lastCaptionEnd.current = Math.max(start, end)
        } else interim += `${interim ? ' ' : ''}${text}`
      }
      onPartial(interim)
    }
    recognition.onerror = event => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      clearTimeout(speechRestartTimer.current)
      if (speechRecognition.current === recognition) speechRecognition.current = null
      statusRef.current = 'error'; setStatus('error')
      const reason = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Allow microphone access and speech recognition in your browser settings.'
        : `Browser speech recognition stopped (${event.error}). Try again.`
      onError(reason)
    }
    recognition.onend = () => {
      if (speechRecognition.current !== recognition) return
      if (statusRef.current !== 'listening') { speechRecognition.current = null; return }
      clearTimeout(speechRestartTimer.current)
      speechRestartTimer.current = setTimeout(() => {
        if (speechRecognition.current !== recognition || statusRef.current !== 'listening') return
        try { recognition.start() } catch { /* the next onend or onerror reports a recoverable browser state */ }
      }, 250)
    }
    recognition.start()
  }, [onCaption, onError, onPartial])

  const start = useCallback(async () => {
    try {
      statusRef.current = 'connecting'; setStatus('connecting')
      modeRef.current = 'server'; setMode('server')
      onError('')
      try {
        await connect()
      } catch {
        close()
        startBrowserRecognition()
        return
      }
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { ...(micId ? { deviceId: { exact: micId } } : {}), channelCount: 1,
          echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      stream.current.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (statusRef.current === 'listening') elapsedBase.current += Math.floor((Date.now() - captureStartedAt.current) / 1000)
        statusRef.current = 'error'; setStatus('error')
        setElapsed(elapsedBase.current)
        onError('The selected microphone disconnected. Stop and select a microphone to continue.')
        void release()
      }, { once: true })
      context.current = new AudioContext()
      const source = context.current.createMediaStreamSource(stream.current)
      const inputRate = context.current.sampleRate, targetRate = 16000, packetSize = targetRate
      const handleSamples = samples => {
        if (statusRef.current === 'paused' || statusRef.current === 'error') return
        let peak = 0
        for (let i = 0; i < samples.length; i += 8) peak = Math.max(peak, Math.abs(samples[i]))
        setLevel(peak)
        const resampled = resampleLinear(samples, inputRate, targetRate)
        const joined = new Float32Array(stash.current.length + resampled.length)
        joined.set(stash.current); joined.set(resampled, stash.current.length)
        let cursor = 0
        while (joined.length - cursor >= packetSize) {
          send(packAudioPacket(joined.subarray(cursor, cursor + packetSize), {
            sequence: sequence.current++, sampleRate: targetRate, startTime: offset.current,
          }))
          offset.current += 1
          cursor += packetSize
        }
        stash.current = joined.slice(cursor)
      }
      if (context.current.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
        await context.current.audioWorklet.addModule(new URL('../worklets/audioCaptureProcessor.js', import.meta.url))
        processor.current = new AudioWorkletNode(context.current, 'pcm-capture', {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1,
        })
        processor.current.port.onmessage = event => {
          if (event.data.flushed) { flushResolver.current?.(); flushResolver.current = null; return }
          if (event.data.samples) handleSamples(new Float32Array(event.data.samples))
        }
      } else {
        // Fallback for older browsers without AudioWorklet support.
        processor.current = context.current.createScriptProcessor(4096, 1, 1)
        processor.current.onaudioprocess = event => {
          handleSamples(event.inputBuffer.getChannelData(0))
          event.outputBuffer.getChannelData(0).fill(0)
        }
      }
      source.connect(processor.current)
      processor.current.connect(context.current.destination)
      statusRef.current = 'listening'; setStatus('listening')
      await loadDevices()
    } catch (error) {
      clearTimeout(speechRestartTimer.current)
      speechRecognition.current?.stop()
      speechRecognition.current = null
      statusRef.current = 'idle'; setStatus('idle')
      await release()
      close()
      onError(error.name === 'NotAllowedError' ? 'Microphone permission was denied. Allow access in your browser settings.'
        : error.name === 'NotFoundError' ? 'No microphone is available. Connect a microphone and try again.'
          : error.message || 'Could not start microphone.')
    }
  }, [close, connect, loadDevices, micId, onError, release, send, startBrowserRecognition])

  const pause = useCallback(() => {
    if (statusRef.current !== 'listening') return
    elapsedBase.current += Math.floor((Date.now() - captureStartedAt.current) / 1000)
    if (modeRef.current === 'browser') {
      clearTimeout(speechRestartTimer.current)
      const recognition = speechRecognition.current
      speechRecognition.current = null
      recognition?.stop()
      onPartial('')
    }
    statusRef.current = 'paused'; setStatus('paused')
  }, [onPartial])
  const resume = useCallback(async () => {
    if (modeRef.current === 'browser') {
      try { startBrowserRecognition() }
      catch (error) { statusRef.current = 'error'; setStatus('error'); onError(error.message) }
      return
    }
    if (context.current?.state === 'suspended') await context.current.resume()
    statusRef.current = 'listening'; setStatus('listening')
  }, [onError, startBrowserRecognition])
  const stop = useCallback(async () => {
    if (statusRef.current === 'listening') elapsedBase.current += Math.floor((Date.now() - captureStartedAt.current) / 1000)
    if (modeRef.current === 'browser') {
      clearTimeout(speechRestartTimer.current)
      const recognition = speechRecognition.current
      speechRecognition.current = null
      recognition?.stop()
      statusRef.current = 'idle'; setStatus('idle')
      onPartial('')
      return
    }
    if (processor.current?.port?.postMessage) {
      await new Promise(resolve => {
        const timeout = setTimeout(() => { flushResolver.current = null; resolve() }, 300)
        flushResolver.current = () => { clearTimeout(timeout); resolve() }
        processor.current.port.postMessage({ type: 'flush' })
      })
    }
    if (stash.current.length) {
      send(packAudioPacket(stash.current, { sequence: sequence.current++, sampleRate: 16000, startTime: offset.current }))
      offset.current += stash.current.length / 16000
    }
    send(JSON.stringify({ type: 'stop' }))
    statusRef.current = 'idle'; setStatus('idle')
    stash.current = new Float32Array(0)
    await release()
  }, [onPartial, release, send])
  const resetElapsed = useCallback(() => { elapsedBase.current = 0; lastCaptionEnd.current = 0; setElapsed(0) }, [])

  return { microphones, micId, setMicId, status, mode, level, elapsed, start, pause, resume, stop, resetElapsed }
}
