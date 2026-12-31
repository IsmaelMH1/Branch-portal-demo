/** Starts the demo: sample services first, then the interface. */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { demoApi } from './demo-api'
import '@fontsource-variable/hanken-grotesk'
import './styles.css'

window.portalApi = demoApi

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
