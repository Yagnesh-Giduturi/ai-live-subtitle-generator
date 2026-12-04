import { Activity } from 'lucide-react'
export default function StatusIndicator({ state }) { const labels = { connected: 'Server connected', connecting: 'Connecting…', error: 'Connection issue', disconnected: 'Server offline' }; return <span className={`connection ${state}`}><Activity size={14}/>{labels[state] || state}</span> }

