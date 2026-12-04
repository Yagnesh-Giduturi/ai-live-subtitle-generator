export function floatToPcm16(samples) {
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]))
    pcm[i] = value < 0 ? value * 32768 : value * 32767
  }
  return pcm
}

export function packAudioPacket(samples, { sequence, sampleRate, startTime }) {
  const pcm = floatToPcm16(samples)
  const packet = new ArrayBuffer(16 + pcm.byteLength)
  const header = new DataView(packet)
  header.setUint32(0, sequence, false)
  header.setUint32(4, sampleRate, false)
  header.setFloat64(8, startTime, false)
  new Uint8Array(packet, 16).set(new Uint8Array(pcm.buffer))
  return packet
}

export function resampleLinear(input, inputRate, outputRate) {
  if (inputRate === outputRate) return input
  const output = new Float32Array(Math.floor(input.length * outputRate / inputRate))
  const ratio = inputRate / outputRate
  for (let i = 0; i < output.length; i++) {
    const position = i * ratio, left = Math.floor(position), fraction = position - left
    output[i] = input[left] * (1 - fraction) + (input[Math.min(left + 1, input.length - 1)] || 0) * fraction
  }
  return output
}
