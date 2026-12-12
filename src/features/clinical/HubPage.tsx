import { Link } from 'react-router-dom'
import { useAuth } from '@/features/authentication/AuthProvider'
import type { AppRole } from '@/types'

const links: { to: string; label: string; roles: AppRole[] | 'all' }[] = [
  { to: '/doctor', label: 'Doctor queue', roles: ['doctor'] },
  { to: '/reception', label: 'Reception and queue', roles: ['receptionist', 'super_admin'] },
  { to: '/nursing', label: 'Nursing notes', roles: ['nurse', 'doctor'] },
  { to: '/admissions', label: 'Admissions and beds', roles: ['doctor', 'nurse', 'receptionist', 'ward_manager', 'super_admin'] },
  { to: '/operations', label: 'Emergency, ambulance, blood bank', roles: ['doctor', 'nurse', 'receptionist', 'lab_technician', 'super_admin'] },
  { to: '/lab', label: 'Laboratory and radiology', roles: ['doctor', 'lab_technician', 'radiology_technician', 'radiologist'] },
  { to: '/pharmacy', label: 'Pharmacy', roles: ['pharmacist', 'super_admin'] },
  { to: '/billing', label: 'Billing', roles: ['accountant', 'super_admin'] },
  { to: '/staff-ops', label: 'Inventory and leave', roles: ['inventory_manager', 'hr_manager', 'super_admin', 'doctor', 'nurse', 'receptionist', 'pharmacist', 'lab_technician', 'accountant'] },
  { to: '/analytics', label: 'Analytics', roles: ['super_admin'] },
  { to: '/insights', label: 'Insights', roles: ['super_admin', 'receptionist', 'doctor'] },
  { to: '/admin', label: 'Administration', roles: ['super_admin', 'hospital_admin'] },
  { to: '/portal', label: 'Patient portal', roles: ['patient'] },
  { to: '/my-records', label: 'My reports and bills', roles: ['patient'] },
  { to: '/attendance', label: 'Attendance and shifts', roles: ['doctor','nurse','receptionist','pharmacist','lab_technician','radiology_technician','accountant','hr_manager','ward_manager','inventory_manager','super_admin'] },
  { to: '/purchasing', label: 'Suppliers and purchase orders', roles: ['inventory_manager', 'super_admin'] },
  { to: '/wards', label: 'Wards and beds', roles: ['ward_manager', 'hospital_admin', 'super_admin'] },
  { to: '/documents', label: 'Documents', roles: ['patient', 'doctor', 'nurse', 'receptionist'] },
  { to: '/addenda', label: 'Consultation corrections', roles: ['doctor'] },
  { to: '/lab-catalogue', label: 'Test catalogue', roles: ['hospital_admin', 'super_admin'] },
  { to: '/prescriptions', label: 'Prescriptions to dispense', roles: ['pharmacist', 'super_admin'] },
  { to: '/notifications', label: 'Notifications', roles: 'all' },
]

export default function HubPage() {
  const { roles } = useAuth()
  const shown = links.filter((l) => l.roles === 'all' || l.roles.some((r) => roles.includes(r)))
  return (
    <main className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-2xl font-semibold">My workspace</h1>
      <ul className="grid gap-2 sm:grid-cols-2">
        {shown.map((l) => <li key={l.to}><Link className="block rounded-xl border p-3" to={l.to}>{l.label}</Link></li>)}
      </ul>
    </main>
  )
}
