import { useRef, useState, type DragEvent } from 'react'
import { FileUp } from 'lucide-react'
import { validateDocumentFile } from '../../schemas'
import { cn } from '../../lib/utils'

interface FileDropzoneProps {
  /** Singular noun shown in the call to action, e.g. "job description". */
  noun: string
  multiple?: boolean
  disabled?: boolean
  onFilesAccepted: (files: File[]) => void
  className?: string
}

/**
 * Drag-and-drop + file-picker zone for PDF/DOCX documents (max 5 MB).
 * Validation happens up-front so the user gets instant feedback.
 */
export function FileDropzone({
  noun,
  multiple = false,
  disabled = false,
  onFilesAccepted,
  className
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    const invalid = files.find((file) => validateDocumentFile(file) !== null)
    if (invalid) {
      setError(validateDocumentFile(invalid) ?? 'Invalid file')
      return
    }
    setError(null)
    onFilesAccepted(multiple ? files : files.slice(0, 1))
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    if (!disabled) handleFiles(event.dataTransfer.files)
  }

  return (
    <div className={className}>
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(event) => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
          disabled
            ? 'cursor-not-allowed border-line bg-neutral-50 opacity-60'
            : dragActive
              ? 'border-primary-500 bg-primary-50'
              : 'border-line bg-surface hover:border-primary-400 hover:bg-primary-50/40'
        )}
      >
        <FileUp className="h-7 w-7 text-primary-600" aria-hidden />
        <p className="text-sm font-medium text-foreground">
          Drag &amp; drop {multiple ? `${noun}s` : `the ${noun}`} here
        </p>
        <p className="text-xs text-muted">
          or <span className="text-primary-600 underline underline-offset-2">browse files</span> — PDF or DOCX, up to 5 MB
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          multiple={multiple}
          className="hidden"
          onChange={(event) => {
            handleFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </div>
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </div>
  )
}