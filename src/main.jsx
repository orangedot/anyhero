import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// A deploy replaces hashed chunks. If a tab that was opened before the deploy
// lazy-loads one of the old chunks, Vite emits `vite:preloadError` after the
// 404. Reload once so the tab picks up the new index + matching chunks.
const RELOAD_KEY = 'anyhero-chunk-reload-at'
const reloadForNewBuild = () => {
  let last = 0
  try { last = Number(sessionStorage.getItem(RELOAD_KEY) || 0) } catch (e) {}
  if (Date.now() - last < 10000) return
  try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())) } catch (e) {}
  window.location.reload()
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  reloadForNewBuild()
})

window.addEventListener('unhandledrejection', (event) => {
  const message = String(event.reason && event.reason.message || event.reason || '')
  if (/dynamically imported module|Importing a module script failed/i.test(message)) {
    reloadForNewBuild()
  }
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)