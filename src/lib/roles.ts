import type { AppRole } from '@/types'

// Where each role lands after sign-in. Real authorization is enforced by RLS, not this map.
const HOME: Record<AppRole, string> = {
  super_admin: '/admin', hospital_admin: '/admin', doctor: '/doctor', nurse: '/nursing',
  receptionist: '/reception', pharmacist: '/prescriptions', lab_technician: '/lab',
  radiology_technician: '/lab', radiologist: '/lab', accountant: '/billing', hr_manager: '/hub',
  ward_manager: '/wards', inventory_manager: '/hub', patient: '/portal',
}
const PRIORITY: AppRole[] = [
  'super_admin','hospital_admin','doctor','nurse','receptionist','pharmacist','lab_technician',
  'radiology_technician','radiologist','accountant','hr_manager','ward_manager','inventory_manager','patient',
]
export function homeFor(roles: AppRole[]): string {
  const r = PRIORITY.find((p) => roles.includes(p))
  return r ? HOME[r] : '/portal'
}
