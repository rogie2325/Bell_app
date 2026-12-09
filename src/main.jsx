import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startVersionWatch } from './demo/version'

startVersionWatch()

// A lazy chunk from an older deploy is gone: reload once onto the new build.
// The session flag stops a reload loop if the chunk is missing for another reason.
window.addEventListener('vite:preloadError', (event) => {
  let tried = false
  try { tried = sessionStorage.getItem('bell-preload-reload') === '1'; sessionStorage.setItem('bell-preload-reload', '1') } catch { /* storage blocked */ }
  if (tried) return
  event.preventDefault()
  window.location.reload()
})
// once a page loads cleanly, allow a future reload again
window.addEventListener('load', () => {
  setTimeout(() => { try { sessionStorage.removeItem('bell-preload-reload'); sessionStorage.removeItem('bell-chunk-reload') } catch { /* ignore */ } }, 5000)
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
