import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthProvider'
import './index.css'
import App from './App.tsx'
import { agencyConfig } from './config/agency.config'
import { isDemoMode } from './services/demoMode'

document.documentElement.lang = agencyConfig.locale
document.title = isDemoMode()
  ? `${agencyConfig.brand.browserTitle} | ${agencyConfig.copy.demoBanner}`
  : agencyConfig.brand.browserTitle
document.documentElement.style.setProperty('--agency-font-body', agencyConfig.fonts.body)
document.documentElement.style.setProperty('--agency-font-display', agencyConfig.fonts.display)

for (const [name, value] of Object.entries(agencyConfig.colors)) {
  const cssName = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
  document.documentElement.style.setProperty(`--agency-color-${cssName}`, value)
}

const descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
if (descriptionTag) descriptionTag.content = agencyConfig.brand.description

const themeColorTag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
if (themeColorTag) themeColorTag.content = agencyConfig.colors.ink

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
