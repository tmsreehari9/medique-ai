import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Adds a fade-and-glow entrance to each section as it scrolls into view.
export default function ScrollFX() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('rv-in'); io.unobserve(e.target) } }), { threshold: 0.12 })
    const t = setTimeout(() => document.querySelectorAll('main section, main .glass').forEach((el) => { el.classList.add('rv'); io.observe(el) }), 150)
    return () => { clearTimeout(t); io.disconnect() }
  }, [pathname])
  return null
}
