class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunk = new Float32Array(4096)
    this.offset = 0
    this.port.onmessage = event => {
      if (event.data?.type !== 'flush') return
      this.flushSamples()
      this.port.postMessage({ flushed: true })
    }
  }

  flushSamples() {
    if (!this.offset) return
    const samples = this.chunk.slice(0, this.offset)
    this.port.postMessage({ samples: samples.buffer }, [samples.buffer])
    this.chunk = new Float32Array(4096)
    this.offset = 0
  }

  process(inputs, outputs) {
    const input = inputs[0]?.[0]
    const output = outputs[0]?.[0]
    if (output) output.fill(0)
    if (input) {
      let cursor = 0
      while (cursor < input.length) {
        const count = Math.min(input.length - cursor, this.chunk.length - this.offset)
        this.chunk.set(input.subarray(cursor, cursor + count), this.offset)
        cursor += count
        this.offset += count
        if (this.offset === this.chunk.length) {
          this.flushSamples()
        }
      }
    }
    return true
  }
}

registerProcessor('pcm-capture', AudioCaptureProcessor)
