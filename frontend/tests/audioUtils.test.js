import { describe, expect, it } from 'vitest'
import { floatToPcm16, packAudioPacket, resampleLinear } from '../src/utils/audioUtils.js'

describe('audio packet utilities', () => {
  it('clips and converts float samples to signed PCM16', () => {
    expect(Array.from(floatToPcm16(new Float32Array([-1, 0, 1, 2])))).toEqual([-32768, 0, 32767, 32767])
  })
  it('writes the network byte order packet metadata', () => {
    const packet = packAudioPacket(new Float32Array([0, 0.5]), { sequence: 7, sampleRate: 16000, startTime: 2.5 })
    const header = new DataView(packet)
    expect(header.getUint32(0, false)).toBe(7)
    expect(header.getUint32(4, false)).toBe(16000)
    expect(header.getFloat64(8, false)).toBe(2.5)
    expect(packet.byteLength).toBe(20)
  })
  it('resamples 48 kHz input to a one second 16 kHz packet', () => {
    expect(resampleLinear(new Float32Array(48000), 48000, 16000).length).toBe(16000)
  })
})
