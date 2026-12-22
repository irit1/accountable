import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans'
import '@fontsource/instrument-serif/400.css'
import '@fontsource-variable/jetbrains-mono'
import './styles/index.css'
import { App } from './app/App'

createRoot(document.getElementById('root')!).render(<App />)
