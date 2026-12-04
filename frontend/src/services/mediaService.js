export async function listMediaDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return { cameras: [], microphones: [] }
  const devices = await navigator.mediaDevices.enumerateDevices()
  return { cameras: devices.filter(d => d.kind === 'videoinput'), microphones: devices.filter(d => d.kind === 'audioinput') }
}

