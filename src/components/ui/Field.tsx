import type { InputHTMLAttributes, ReactNode } from 'react'

export function Field({ label, error, children, ...p }: { label: string; error?: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = p.id ?? p.name
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {children ?? <input id={id} className="field" aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} {...p} />}
      {error && <p id={`${id}-e`} role="alert" className="mt-1 text-sm text-crit">{error}</p>}
    </div>
  )
}
