import { z } from 'zod'

export const email = z.string().trim().toLowerCase().email('Enter a valid email address')

export const password = z.string()
  .min(10, 'Use at least 10 characters')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/\d/, 'Add a number')

export const mobile = z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number')

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(120),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter your date of birth')
    .refine((d) => new Date(d) <= new Date(), 'Date of birth cannot be in the future')
    .refine((d) => new Date(d).getFullYear() >= 1900, 'Enter a valid date of birth'),
  gender: z.enum(['female', 'male', 'other', 'undisclosed'], { errorMap: () => ({ message: 'Choose an option' }) }),
  email,
  mobile,
  address: z.string().trim().min(5, 'Enter your address').max(300),
  emergency_contact_name: z.string().trim().min(2, 'Enter a contact name').max(120),
  emergency_contact_phone: mobile,
  password,
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })

export type RegisterInput = z.infer<typeof registerSchema>
