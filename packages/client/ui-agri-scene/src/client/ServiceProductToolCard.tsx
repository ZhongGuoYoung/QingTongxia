/** Product draft preview and authenticated document delivery in the conversation. */
import { useEffect, useRef, useState } from 'react'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { AgriProductExportResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'
import css from './AnalysisToolCard.module.css'

/** Document download and real-time invalidation actions supplied by the authenticated business service. */
export interface ServiceProductToolCardInjected {
  readonly exportServiceProduct: (productId: string, format: 'docx' | 'pdf') => Promise<AgriProductExportResult>
  readonly openServiceProduct: (productId: string) => void
  readonly dispatchWorkbenchMeta?: (meta: UiActionsMeta, callId?: string) => void
}

type Props = ToolCallViewProps & PropsLocale<'scene'> & InjectFace<ServiceProductToolCardInjected>

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null
}

/** Show persisted product content and export the server's current document. */
export function ServiceProductToolCard(props: Props) {
  return <ServiceProductResultCard {...props} dispatchInitial={true} />
}

/** Render stored draft sections outside the execution process as well. */
export function ServiceProductResultCard({
  block,
  callId,
  t,
  exportServiceProduct,
  openServiceProduct,
  dispatchWorkbenchMeta,
  dispatchInitial = true,
}: Pick<Props, 'block' | 't'> & { readonly callId?: string; readonly dispatchInitial?: boolean } & ServiceProductToolCardInjected) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const mounted = useRef(true)
  const dispatchedRef = useRef<string | null>(null)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const settled = 'kind' in block
  const rawMeta = settled ? block.meta : undefined
  const actionsMeta = isUiActionsMeta(rawMeta) ? rawMeta : null
  useEffect(() => {
    if (!dispatchInitial || actionsMeta === null || dispatchWorkbenchMeta === undefined) return
    const key = callId ?? actionsMeta.message
    if (dispatchedRef.current === key) return
    dispatchedRef.current = key
    dispatchWorkbenchMeta(actionsMeta, callId)
  }, [actionsMeta, callId, dispatchInitial, dispatchWorkbenchMeta])
  if (!settled) return <div role="status">{t('analysis.loading')}</div>
  if (block.isError) return <div role="alert">{block.content.map(item => item.type === 'text' ? item.text : '').join(' ') || t('delivery.unavailable')}</div>
  const meta = actionsMeta
  const data = record(meta?.datasets?.['product:draft'] ?? meta?.datasets?.['product:status'])
  if (data === null || typeof data.product_id !== 'string' || typeof data.title !== 'string') return <div role="status">{t('delivery.unavailable')}</div>
  const productId = data.product_id
  const version = record(data.current_version)
  const content = record(version?.edited_content) ?? record(version?.ai_content)
  const sections = Array.isArray(content?.sections) ? content.sections.flatMap(item => {
    const section = record(item)
    return typeof section?.section_code === 'string' && typeof section.title === 'string' && typeof section.body === 'string'
      ? [{ code: section.section_code, title: section.title, body: section.body }] : []
  }) : []

  const download = async (format: 'docx' | 'pdf'): Promise<void> => {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      const result = await exportServiceProduct(productId, format)
      if (!mounted.current) return
      const link = document.createElement('a')
      link.href = result.dataUrl
      link.download = result.filename
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (error) {
      console.warn('[ui-agri-scene] product export failed', error)
      if (mounted.current) setFailed(true)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return <section className={css.card} aria-label={data.title}>
    <header className={css.header}>
      <strong>{data.title}</strong>
      <span>{productId}{typeof data.current_version_no === 'number' ? <> · {t('products.versionNumber', { number: data.current_version_no })}</> : null}</span>
    </header>
    <p className={css.summary}>{data.status === 'draft' ? t('delivery.review') : String(data.status ?? '')}</p>
    {sections.length > 0 ? <details>
      <summary>{t('delivery.preview')}</summary>
      <div className={css.sections}>{sections.map(section => <section key={section.code}>
        <h4>{section.title}</h4><p>{section.body}</p>
      </section>)}</div>
    </details> : <p>{t('delivery.previewUnavailable')}</p>}
    <div className={css.header} aria-busy={busy}>
      <button type="button" onClick={() => openServiceProduct(productId)}>{t('delivery.openProduct')}</button>
      <button type="button" disabled={busy} onClick={() => { void download('docx') }}>{t('delivery.word')}</button>
      <button type="button" disabled={busy} onClick={() => { void download('pdf') }}>{t('delivery.pdf')}</button>
      {busy ? <span role="status">{t('delivery.busy')}</span> : null}
    </div>
    <p className={css.summary}>{t('delivery.latest')}</p>
    {failed ? <p role="alert" className={css.error}>{t('delivery.failed')}</p> : null}
  </section>
}
