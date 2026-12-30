import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router-dom'
import { Analytics } from "@vercel/analytics/react"

createRoot(document.getElementById('root')!).render(
    <BrowserRouter>
    {/* The part after # can hold shared code, which must not leave the browser. */}
    <Analytics beforeSend={event => ({ ...event, url: event.url.split('#')[0] })} />
        <App />
    </BrowserRouter>
)
