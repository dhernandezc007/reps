import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { connect } from './store.js'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)
connect()

// Offline support for the home screen version. Hosts that block it are fine without.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !window.claude)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
