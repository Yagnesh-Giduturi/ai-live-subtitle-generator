import { X } from 'lucide-react'

export default function SettingsPanel({ open, onClose, settings, onChange }) {
  if (!open) return null
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="settings-heading"><div><span className="eyebrow">CAPTION PREFERENCES</span><h2 id="settings-title">Settings</h2></div><button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={17}/></button></div>
      <div className="setting-item"><div><strong>Live partial captions</strong><small>Show interim words while speech is still being processed</small></div><input aria-label="Live partial captions" type="checkbox" checked={settings.showPartial} onChange={e => onChange({ ...settings, showPartial: e.target.checked })}/></div>
      <div className="setting-item"><div><strong>Caption size</strong><small>Adjust text over the camera preview</small></div><select value={settings.fontScale} onChange={e => onChange({ ...settings, fontScale: Number(e.target.value) })}><option value="0.85">Compact</option><option value="1">Standard</option><option value="1.2">Large</option></select></div>
      <div className="setting-note">Output captions remain in English. Speech is processed locally by the configured Faster-Whisper model.</div>
    </section>
  </div>
}
