import { Languages } from 'lucide-react'
export default function LanguageIndicator({ language }) { return <div className="mini-stat"><Languages size={15}/><span>Detected language</span><b>{language || '—'}</b></div> }

