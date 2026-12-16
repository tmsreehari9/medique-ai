import { useEffect, useState } from 'react'

export default function WelcomeSplash() {
  const [show, setShow] = useState(() => { try { return !sessionStorage.getItem('lc-welcome') } catch { return false } })
  useEffect(() => {
    if (!show) return
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => close(), 6000)
    return () => { clearTimeout(t); document.body.style.overflow = '' }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])
  const close = () => { try { sessionStorage.setItem('lc-welcome', '1') } catch { /* ignore */ } document.body.style.overflow = ''; setShow(false) }
  if (!show) return null
  return (
    <div className="splash fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950" role="dialog" aria-label="Welcome to Life Care Hospital">
      <img src="/brand/banner.jpg" alt="Life Care Hospital: Your Health, Our Priority" className="splash-img absolute inset-0 h-full w-full object-cover" />
      <button onClick={close} className="btn btn-primary splash-btn absolute bottom-10">Enter Life Care Hospital</button>
      <button onClick={close} className="absolute right-4 top-4 rounded-full bg-black/40 px-3 py-1 text-sm text-white" aria-label="Skip">Skip ✕</button>
    </div>
  )
}
