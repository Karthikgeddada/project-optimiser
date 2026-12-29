import { z } from 'zod'

// ---------- Auth ----------

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

export const registerSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address')
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>

// ---------- Settings ----------

export const profileSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address')
})

export type ProfileInput = z.infer<typeof profileSchema>

// ---------- Uploads ----------

export const MAX_UPLOAD_MB = 5
export const SUPPORTED_DOC_EXTENSIONS = ['.pdf', '.docx'] as const

export const fileValidationSchema = z
  .instanceof(File, { message: 'Select a file' })
  .refine(
    (file) => {
      const name = file.name.toLowerCase()
      return SUPPORTED_DOC_EXTENSIONS.some((ext) => name.endsWith(ext))
    },
    { message: 'Only PDF and DOCX files are supported' }
  )
  .refine((file) => file.size <= MAX_UPLOAD_MB * 1024 * 1024, {
    message: `File must be smaller than ${MAX_UPLOAD_MB} MB`
  })

/** Validate a single uploaded file; returns an error message or null. */
export function validateDocumentFile(file: File): string | null {
  const result = fileValidationSchema.safeParse(file)
  return result.success ? null : result.error.issues[0]?.message ?? 'Invalid file'
}