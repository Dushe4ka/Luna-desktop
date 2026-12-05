import '@fontsource-variable/inter/wght.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/forms.css'
import './styles/main.css'
import './styles/chat.css'
import './styles/lists.css'
import './styles/settings.css'
import './styles/orb.css'
import './styles/panel.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// Окна значка и панели прозрачные: фон полного окна им не нужен.
if (new URLSearchParams(window.location.search).get('view') !== 'main') {
  document.body.classList.add('overlay')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
