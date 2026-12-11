import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/index.css'
import AppRoutes from './routes'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import { ThemeProvider } from './components/layout/ThemeProvider'
import { AuthProvider } from './features/authentication/AuthProvider'
import { useSettings } from './lib/useSettings'

function Shell() {
  const s = useSettings()
  return (
    <>
      {s.demo_mode === 'true' && <p className="bg-warn/20 py-1 text-center text-sm">Demonstration system with fictional data. Not a real hospital service.</p>}
      <Navbar />
      <AppRoutes />
      <Footer />
    </>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter><ThemeProvider><AuthProvider><Shell /></AuthProvider></ThemeProvider></BrowserRouter>
  </React.StrictMode>,
)
