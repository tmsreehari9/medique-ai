import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'

type Doc = { id: string; path: string; file_name: string; created_at: string }
const ok = ['application/pdf', 'image/png', 'image/jpeg']

export default function DocumentsPage() {
  const { roles, session } = useAuth()
  const staff = ['doctor', 'nurse', 'receptionist'].some((r) => roles.includes(r as never))
  const [pid, setPid] = useState<string | null>(null)
  const [docs, setDocs] = useState<Doc[]>([])
  const [msg, setMsg] = useState('')
  const list = async (id: string) => {
    const { data } = await supabase.from('patient_documents').select('id,path,file_name,created_at').eq('patient_id', id).order('created_at', { ascending: false })
    setDocs((data ?? []) as Doc[])
  }
  useEffect(() => {
    if (staff || !session) return
    void (async () => {
      const { data } = await supabase.from('patients').select('id').eq('user_id', session.user.id).maybeSingle()
      if (data) { setPid(data.id); await list(data.id) }
    })()
  }, [staff, session])
  const find = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const { data } = await supabase.from('patients').select('id').eq('patient_code', String(new FormData(e.currentTarget).get('code')).trim()).maybeSingle()
    setMsg(data ? '' : 'Patient not found'); setPid(data?.id ?? null); setDocs([])
    if (data) await list(data.id)
  }
  const upload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const file = (form.elements.namedItem('file') as HTMLInputElement).files?.[0]
    if (!file || !pid) return
    if (!ok.includes(file.type)) return setMsg('Only PDF, PNG or JPEG files are allowed.')
    if (file.size > 5 * 1024 * 1024) return setMsg('File must be 5 MB or smaller.')
    const path = `${pid}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`
    const up = await supabase.storage.from('patient-docs').upload(path, file, { contentType: file.type })
    if (up.error) return setMsg(up.error.message)
    const { error } = await supabase.rpc('register_document', { p_patient: pid, p_path: path, p_name: file.name })
    setMsg(error ? error.message : 'Uploaded')
    form.reset(); await list(pid)
  }
  const remove = async (id: string) => {
    if (!window.confirm('Delete this document permanently?')) return
    const { error } = await supabase.rpc('delete_document', { p_id: id })
    setMsg(error ? error.message : 'Deleted')
    if (pid) await list(pid)
  }
  const open = async (path: string) => {
    const { data, error } = await supabase.storage.from('patient-docs').createSignedUrl(path, 60)
    if (error || !data) setMsg(error?.message ?? 'Could not open file')
    else window.open(data.signedUrl, '_blank', 'noopener')
  }
  const c = 'rounded border bg-transparent p-1'
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Documents</h1>
      <p className="text-sm">PDF, PNG or JPEG, up to 5 MB. Files are private.</p>
      {staff && <form onSubmit={find} className="flex gap-2"><input name="code" required placeholder="Patient ID" className={c} /><button className={c}>Find</button></form>}
      <p role="status">{msg}</p>
      {pid && (
        <>
          <form onSubmit={upload} className="flex flex-wrap gap-2"><input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required aria-label="File" /><button className={c}>Upload</button></form>
          {docs.length === 0 && <p>No documents yet.</p>}
          {docs.map((d) => <div key={d.id} className="flex gap-2 rounded-xl border p-2"><span className="flex-1">{d.file_name}</span><button className={c} onClick={() => void open(d.path)}>Open</button><button className={c} onClick={() => void remove(d.id)}>Delete</button></div>)}
        </>
      )}
    </main>
  )
}
