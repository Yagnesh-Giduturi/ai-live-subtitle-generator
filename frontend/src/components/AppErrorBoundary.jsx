import { Component } from 'react'

export default class AppErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, details) {
    console.error('The dashboard could not render.', error, details.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return <main role="alert" style={{
      minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px',
      background: '#080d18', color: '#e7ebf4', fontFamily: 'system-ui, sans-serif',
    }}>
      <section style={{ maxWidth: '640px', width: '100%', padding: '24px', border: '1px solid #522e39', borderRadius: '12px', background: '#15111a' }}>
        <h1 style={{ marginTop: 0, fontSize: '22px' }}>The dashboard hit an error</h1>
        <p style={{ color: '#c3cede' }}>Reload the page. If this message returns, share the error below so it can be diagnosed.</p>
        <pre style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', color: '#f0a3a4', fontSize: '13px' }}>{this.state.error.message}</pre>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: '9px 13px', border: 0, borderRadius: '6px', background: '#5285d2', color: 'white', cursor: 'pointer' }}>Reload page</button>
      </section>
    </main>
  }
}
