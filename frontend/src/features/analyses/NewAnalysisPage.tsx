import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ClipboardPaste, FileText, FileUp, Loader2, ScanSearch, Trash2, X } from 'lucide-react'
import { api } from '../../services'
import type { Job, UploadedResume } from '../../types'
import { FileDropzone } from '../../components/common/FileDropzone'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card'
import { cn, formatBytes } from '../../lib/utils'

/** Upload lifecycle for a single file, tracked in page state. */
type UploadState =
  | { status: 'uploading'; file: File }
  | { status: 'uploaded'; file: File; record: Job | UploadedResume }
  | { status: 'error'; file: File; message: string }

function UploadRow({
  name,
  size,
  status,
  message,
  onRemove
}: {
  name: string
  size: number
  status: 'uploading' | 'uploaded' | 'error'
  message?: string
  onRemove: () => void
}) {
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-line bg-surface px-3 py-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-primary-50">
        <FileText className="h-4 w-4 text-primary-600" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted">
          {formatBytes(size)}
          {status === 'uploading' ? ' · uploading…' : ''}
          {status === 'error' && message ? ` · ${message}` : ''}
        </p>
      </div>
      {status === 'uploading' && <Loader2 className="h-4 w-4 animate-spin text-primary-600" aria-hidden />}
      {status === 'uploaded' && <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />}
      {status === 'error' && <Badge variant="destructive">failed</Badge>}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-red-50 hover:text-danger"
      >
        {status === 'uploaded' ? <Trash2 className="h-4 w-4" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  )
}

/** Minimum length the backend accepts for a pasted job description. */
const MIN_JOB_TEXT_CHARS = 100

export default function NewAnalysisPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [jobUpload, setJobUpload] = useState<UploadState | null>(null)
  const [resumeUploads, setResumeUploads] = useState<UploadState[]>([])
  const [jobMode, setJobMode] = useState<'file' | 'paste'>('file')
  const [jobText, setJobText] = useState('')

  const startScan = useMutation({
    mutationFn: async () => {
      if (!jobUpload || jobUpload.status !== 'uploaded') throw new Error('Upload a job description first.')
      const job = jobUpload.record as Job
      const resumeIds = resumeUploads
        .filter((r): r is Extract<UploadState, { status: 'uploaded' }> => r.status === 'uploaded')
        .map((r) => r.record.id)
      return api.startAnalysis({ jobId: job.id, resumeIds })
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries()
      const ids = result.analyses.map((a) => a.id).join(',')
      navigate(`/processing?ids=${ids}`)
    }
  })

  const uploadJob = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    setJobUpload({ status: 'uploading', file })
    try {
      const record = await api.uploadJobDescription(file)
      setJobUpload({ status: 'uploaded', file, record })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    } catch (error) {
      setJobUpload({
        status: 'error',
        file,
        message: error instanceof Error ? error.message : 'Upload failed.'
      })
    }
  }

  const submitPastedJob = async () => {
    const text = jobText.trim()
    if (text.length < MIN_JOB_TEXT_CHARS) return
    const file = new File([text], 'pasted-job-description.txt', { type: 'text/plain' })
    setJobUpload({ status: 'uploading', file })
    try {
      const record = await api.createJobFromText(text)
      setJobUpload({ status: 'uploaded', file, record })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    } catch (error) {
      setJobUpload({
        status: 'error',
        file,
        message: error instanceof Error ? error.message : 'Could not save the pasted description.'
      })
    }
  }

  const uploadResumes = async (files: File[]) => {
    for (const file of files) {
      setResumeUploads((prev) => [...prev, { status: 'uploading', file }])
      try {
        const record = await api.uploadResume(file)
        setResumeUploads((prev) =>
          prev.map((item) =>
            item.status === 'uploading' && item.file === file
              ? { status: 'uploaded', file, record }
              : item
          )
        )
      } catch (error) {
        setResumeUploads((prev) =>
          prev.map((item) =>
            item.status === 'uploading' && item.file === file
              ? { status: 'error', file, message: error instanceof Error ? error.message : 'Upload failed.' }
              : item
          )
        )
      }
    }
  }

  const removeResume = async (index: number) => {
    const item = resumeUploads[index]
    if (!item) return
    setResumeUploads((prev) => prev.filter((_, i) => i !== index))
    if (item.status === 'uploaded') {
      try {
        await api.deleteResume(item.record.id)
      } catch {
        // removing from the UI is enough if the mock record is already gone
      }
    }
  }

  const removeJob = async () => {
    if (!jobUpload) return
    const record = jobUpload.status === 'uploaded' ? jobUpload.record : null
    setJobUpload(null)
    if (record) {
      try {
        await api.deleteJob(record.id)
        void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      } catch {
        // ignore — local state already cleared
      }
    }
  }

  const readyResumes = resumeUploads.filter((r) => r.status === 'uploaded').length
  const uploadsInProgress =
    (jobUpload?.status === 'uploading' ? 1 : 0) +
    resumeUploads.filter((r) => r.status === 'uploading').length

  const canScan =
    jobUpload?.status === 'uploaded' && readyResumes >= 1 && uploadsInProgress === 0 && !startScan.isPending

  const uploadedJob = jobUpload?.status === 'uploaded' ? (jobUpload.record as Job) : null

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">New analysis</h1>
        <p className="mt-0.5 text-sm text-muted">
          Add a job description (upload a file or paste the text) and one or more resumes, then
          run the scan.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Job description upload */}
        <Card>
          <CardHeader>
            <CardTitle>1 · Job description</CardTitle>
            <CardDescription>
              {jobMode === 'file'
                ? 'PDF or DOCX, up to 5 MB. One job description per scan.'
                : `Paste the complete description — at least ${MIN_JOB_TEXT_CHARS} characters.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {jobUpload ? (
              <>
                <UploadRow
                  name={jobUpload.file.name}
                  size={jobUpload.file.size}
                  status={jobUpload.status}
                  message={'message' in jobUpload ? jobUpload.message : undefined}
                  onRemove={() => void removeJob()}
                />
                {uploadedJob ? (
                  <div className="rounded-[10px] bg-primary-50/60 px-3 py-2.5 text-xs leading-relaxed text-muted">
                    Uploaded as <span className="font-medium text-foreground">{uploadedJob.title}</span> at{' '}
                    <span className="font-medium text-foreground">{uploadedJob.company}</span> (demo
                    metadata — the real backend will read these from the document).
                  </div>
                ) : null}
                {jobUpload.status === 'uploaded' ? (
                  <p className="text-xs text-muted">
                    To replace the file, remove it first, then upload the new one.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <div
                  className="flex gap-1 rounded-[10px] border border-line bg-surface p-1"
                  role="tablist"
                  aria-label="Job description input mode"
                >
                  {(
                    [
                      ['file', 'Upload file', FileUp],
                      ['paste', 'Paste text', ClipboardPaste]
                    ] as const
                  ).map(([mode, label, Icon]) => (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={jobMode === mode}
                      onClick={() => setJobMode(mode)}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-[7px] px-3 py-1.5 text-sm font-medium transition-colors',
                        jobMode === mode
                          ? 'bg-primary-50 text-primary-700'
                          : 'text-muted hover:bg-primary-50/60 hover:text-foreground'
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                      {label}
                    </button>
                  ))}
                </div>
                {jobMode === 'file' ? (
                  <FileDropzone noun="job description" onFilesAccepted={(files) => void uploadJob(files)} />
                ) : (
                  <div className="flex flex-col gap-2">
                    <textarea
                      value={jobText}
                      onChange={(event) => setJobText(event.target.value)}
                      placeholder="Paste the complete job description here — copy it straight from the job posting…"
                      rows={9}
                      className="w-full resize-y rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted/70 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-muted">
                        {jobText.trim().length} characters · minimum {MIN_JOB_TEXT_CHARS}
                      </p>
                      <Button
                        size="sm"
                        disabled={jobText.trim().length < MIN_JOB_TEXT_CHARS}
                        onClick={() => void submitPastedJob()}
                      >
                        Use this description
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Resume upload */}
        <Card>
          <CardHeader>
            <CardTitle>2 · Resumes</CardTitle>
            <CardDescription>PDF or DOCX, up to 5 MB each. Multiple resumes allowed.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <FileDropzone noun="resume" multiple onFilesAccepted={(files) => void uploadResumes(files)} />
            {resumeUploads.length > 0 ? (
              <div className="flex flex-col gap-2">
                {resumeUploads.map((item, index) => (
                  <UploadRow
                    key={`${item.file.name}-${item.file.size}-${item.file.lastModified}`}
                    name={item.file.name}
                    size={item.file.size}
                    status={item.status}
                    message={'message' in item ? item.message : undefined}
                    onRemove={() => void removeResume(index)}
                  />
                ))}
                <p className="text-xs text-muted">
                  {readyResumes} of {resumeUploads.length} resume{resumeUploads.length === 1 ? '' : 's'} ready
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Scan */}
      <Card>
        <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Ready to scan</p>
            <p className="mt-0.5 text-sm text-muted">
              {uploadedJob ? `Job: ${uploadedJob.title}` : 'No job description uploaded yet'} ·{' '}
              {readyResumes} resume{readyResumes === 1 ? '' : 's'} ready
            </p>
            {startScan.isError ? (
              <p className="mt-1 text-sm text-danger">
                {(startScan.error as Error).message}
              </p>
            ) : null}
          </div>
          <Button size="lg" disabled={!canScan} onClick={() => startScan.mutate()}>
            {startScan.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Starting scan…
              </>
            ) : (
              <>
                <ScanSearch className="h-5 w-5" aria-hidden />
                Scan {readyResumes > 0 ? `${readyResumes} resume${readyResumes === 1 ? '' : 's'}` : ''}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <p className="text-xs leading-relaxed text-muted">
        Demo build note: uploads are simulated by a local mock service (files are not sent
        anywhere), and the scan runs as a simulated multi-stage workflow. The real backend will
        replace both in the next stage without changing this interface.
      </p>
    </div>
  )
}