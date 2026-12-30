import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import './index.css'
import App from './App.jsx'
import { AlertsProvider } from './context/AlertsContext'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { SiteSettingsProvider } from './context/SiteSettingsContext'
import { I18nProvider } from './i18n'
import ScrollToTop from './components/ScrollToTop'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <SiteSettingsProvider>
          <AuthProvider>
            <I18nProvider>
              <AlertsProvider>
                <App />
              </AlertsProvider>
            </I18nProvider>
            <ScrollToTop />
            <Toaster
              position="top-right"
              toastOptions={{
                style: { background: 'var(--color-surface-1)', color: 'var(--ink)', border: '1px solid var(--line-strong)' },
              }}
            />
          </AuthProvider>
        </SiteSettingsProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
