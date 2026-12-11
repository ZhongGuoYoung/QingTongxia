/**
 * Modal dialog for uploading Word, PDF, Markdown, or text documents into the
 * observable knowledge ingestion pipeline.
 */
import { useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriKnowledgeCategory, AgriKnowledgeUploadRequest } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'

const MAX_BROWSER_UPLOAD_BYTES = 30 * 1024 * 1024

const CATEGORIES: readonly { readonly value: AgriKnowledgeCategory; readonly labelKey: SceneKey }[] = [
  { value: 'material', labelKey: 'knowledge.catMaterial' },
  { value: 'rule', labelKey: 'knowledge.catRule' },
  { value: 'growth_advice', labelKey: 'knowledge.catGrowthAdvice' },
  { value: 'case', labelKey: 'knowledge.catCase' },
  { value: 'expert_exp', labelKey: 'knowledge.catExpertExp' },
  { value: 'template', labelKey: 'knowledge.catTemplate' },
  { value: 'indicator', labelKey: 'knowledge.catIndicator' },
]

function splitTags(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map(part => part.trim())
    .filter(part => part.length > 0)
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => { reject(new Error('Failed to read file bytes')) }
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.readAsDataURL(file)
  })
}

function toOffsetIso(localValue: string): string | undefined {
  const trimmed = localValue.trim()
  if (trimmed.length === 0) return undefined
  if (trimmed.length === 16) return `${trimmed}:00+08:00`
  return trimmed
}

/** Props for KnowledgeUploadModal. */
export interface KnowledgeUploadModalProps {
  readonly open: boolean
  readonly t: TranslateNS<'scene'>
  readonly onClose: () => void
  readonly onUpload: (request: AgriKnowledgeUploadRequest) => Promise<void>
}

/**
 * Render the document upload modal for the knowledge management workbench.
 * @param props - Modal open state, locale helper, and upload handler.
 * @returns Portaled Modal dialog when open.
 */
export function KnowledgeUploadModal({
  open,
  t,
  onClose,
  onUpload,
}: KnowledgeUploadModalProps): ReactNode {
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<AgriKnowledgeCategory>('material')
  const [sourceOrg, setSourceOrg] = useState('')
  const [authorityNote, setAuthorityNote] = useState('')
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')
  const [areaInput, setAreaInput] = useState('')
  const [growthInput, setGrowthInput] = useState('')
  const [hazardInput, setHazardInput] = useState('')
  const [isAuthoritative, setIsAuthoritative] = useState(false)
  const [chunkSize, setChunkSize] = useState('500')
  const [chunkOverlap, setChunkOverlap] = useState('80')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetForm = (): void => {
    setFile(null)
    setTitle('')
    setCategory('material')
    setSourceOrg('')
    setAuthorityNote('')
    setValidFrom('')
    setValidTo('')
    setAreaInput('')
    setGrowthInput('')
    setHazardInput('')
    setIsAuthoritative(false)
    setChunkSize('500')
    setChunkOverlap('80')
    setShowAdvanced(false)
    setError(null)
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.target.files?.[0] ?? null
    setError(null)
    if (picked !== null && picked.size > MAX_BROWSER_UPLOAD_BYTES) {
      setFile(null)
      setError(t('knowledge.uploadFileTooLarge'))
      return
    }
    setFile(picked)
    if (picked !== null && title.trim() === '') {
      const stem = picked.name.replace(/\.[^.]+$/, '')
      setTitle(stem)
    }
  }

  const handleSubmit = async (): Promise<void> => {
    if (file === null) {
      setError(t('knowledge.uploadFileRequired'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const contentBase64 = await fileToBase64(file)
      const parsedSize = Number.parseInt(chunkSize, 10)
      const parsedOverlap = Number.parseInt(chunkOverlap, 10)
      const vf = toOffsetIso(validFrom)
      const vt = toOffsetIso(validTo)
      await onUpload({
        filename: file.name,
        contentBase64,
        mimeType: file.type || 'application/octet-stream',
        ...(title.trim() ? { title: title.trim() } : {}),
        category,
        ...(sourceOrg.trim() ? { sourceOrg: sourceOrg.trim() } : {}),
        ...(authorityNote.trim() ? { authorityNote: authorityNote.trim() } : {}),
        ...(vf ? { validFrom: vf } : {}),
        ...(vt ? { validTo: vt } : {}),
        areaScope: splitTags(areaInput),
        growthScope: splitTags(growthInput),
        hazardType: splitTags(hazardInput),
        ...(isAuthoritative ? { isAuthoritative: true } : {}),
        chunkSize: Number.isFinite(parsedSize) ? parsedSize : 500,
        chunkOverlap: Number.isFinite(parsedOverlap) ? parsedOverlap : 80,
      })
      resetForm()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => { if (!submitting) onClose() }}
      title={t('knowledge.uploadModalTitle')}
      description={t('knowledge.uploadFileHint')}
      closeLabel={t('panel.close')}
      footer={(
        <div className={css.modalFooter}>
          <button type="button" className={pageCss.actionButton} disabled={submitting} onClick={onClose}>
            {t('knowledge.cancel')}
          </button>
          <button
            type="button"
            className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
            disabled={submitting || file === null}
            onClick={() => { void handleSubmit() }}
          >
            {submitting ? t('knowledge.uploadSubmitting') : t('knowledge.uploadSubmit')}
          </button>
        </div>
      )}
    >
      <div className={css.formGrid}>
        {error === null ? null : (
          <div className={`${pageCss.noticeBar} ${css.fieldFull}`} role="alert">
            <span>{error}</span>
          </div>
        )}

        <label className={`${css.field} ${css.fieldFull}`}>
          <span className={css.fieldLabel}>{t('knowledge.uploadFileLabel')}</span>
          <input
            type="file"
            data-modal-autofocus=""
            accept=".docx,.pdf,.md,.markdown,.txt"
            className={css.textInput}
            onChange={handleFileChange}
          />
        </label>

        <label className={css.field}>
          <span className={css.fieldLabel}>{t('knowledge.uploadTitleLabel')}</span>
          <input
            type="text"
            className={css.textInput}
            value={title}
            onChange={(event) => { setTitle(event.target.value) }}
          />
        </label>

        <label className={css.field}>
          <span className={css.fieldLabel}>{t('knowledge.uploadCategoryLabel')}</span>
          <select
            className={css.textInput}
            value={category}
            onChange={(event) => { setCategory(event.target.value as AgriKnowledgeCategory) }}
          >
            {CATEGORIES.map(item => (
              <option key={item.value} value={item.value}>{t(item.labelKey)}</option>
            ))}
          </select>
        </label>

        <label className={css.field}>
          <span className={css.fieldLabel}>{t('knowledge.uploadSourceOrgLabel')}</span>
          <input
            type="text"
            className={css.textInput}
            value={sourceOrg}
            onChange={(event) => { setSourceOrg(event.target.value) }}
          />
        </label>

        <label className={css.field}>
          <span className={css.fieldLabel}>{t('knowledge.metaValidFrom')}</span>
          <input
            type="datetime-local"
            className={css.textInput}
            value={validFrom}
            onChange={(event) => { setValidFrom(event.target.value) }}
          />
        </label>

        <label className={css.field}>
          <span className={css.fieldLabel}>{t('knowledge.metaValidTo')}</span>
          <input
            type="datetime-local"
            className={css.textInput}
            value={validTo}
            onChange={(event) => { setValidTo(event.target.value) }}
          />
        </label>

        <div className={css.fieldFull}>
          <button
            type="button"
            className={pageCss.chip}
            onClick={() => { setShowAdvanced(current => !current) }}
          >
            {t('knowledge.uploadAdvancedToggle')}
          </button>
        </div>

        {showAdvanced ? (
          <>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.metaAuthorityNote')}</span>
              <input
                type="text"
                className={css.textInput}
                value={authorityNote}
                onChange={(event) => { setAuthorityNote(event.target.value) }}
              />
            </label>

            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.metaAreaScope')}</span>
              <input
                type="text"
                className={css.textInput}
                value={areaInput}
                onChange={(event) => { setAreaInput(event.target.value) }}
              />
            </label>

            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.uploadGrowthLabel')}</span>
              <input
                type="text"
                className={css.textInput}
                value={growthInput}
                onChange={(event) => { setGrowthInput(event.target.value) }}
              />
            </label>

            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.uploadHazardLabel')}</span>
              <input
                type="text"
                className={css.textInput}
                value={hazardInput}
                onChange={(event) => { setHazardInput(event.target.value) }}
              />
            </label>

            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.chunkSizeLabel')}</span>
              <input
                type="number"
                min={150}
                max={2000}
                className={css.textInput}
                value={chunkSize}
                onChange={(event) => { setChunkSize(event.target.value) }}
              />
            </label>

            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.chunkOverlapLabel')}</span>
              <input
                type="number"
                min={0}
                max={500}
                className={css.textInput}
                value={chunkOverlap}
                onChange={(event) => { setChunkOverlap(event.target.value) }}
              />
            </label>

            <label className={`${css.checkboxLabel} ${css.fieldFull}`}>
              <input
                type="checkbox"
                checked={isAuthoritative}
                onChange={(event) => { setIsAuthoritative(event.target.checked) }}
              />
              <span>{t('knowledge.metaAuthoritative')}</span>
            </label>
          </>
        ) : null}
      </div>
    </Modal>
  )
}
