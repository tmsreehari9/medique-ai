export type AppRole =
  | 'super_admin' | 'hospital_admin' | 'doctor' | 'nurse' | 'receptionist' | 'pharmacist'
  | 'lab_technician' | 'radiology_technician' | 'radiologist' | 'accountant' | 'hr_manager'
  | 'ward_manager' | 'inventory_manager' | 'patient'

export interface Department {
  id: string; name: string; slug: string; description: string | null; consultation_fee: number
}
