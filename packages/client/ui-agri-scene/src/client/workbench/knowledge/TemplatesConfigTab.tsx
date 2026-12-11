/**
 * Five service product templates configuration and live preview tab.
 * Supports inspecting variable dictionaries and section templates,
 * live sample rendering with missing-required-field blocking, creating
 * new templates, and editing existing templates.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { AgriServiceTemplateItem } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { analysisPrompt } from '../../contract/analysis.ts'
import type { GovernanceTabsActions, SceneT } from './governance-types.ts'
import css from './GovernanceTabs.module.css'

interface VariableRow {
  readonly key: string
  readonly label: string
  readonly required: boolean
  readonly defaultValue: string
}

interface SectionRow {
  readonly sectionCode: string
  readonly title: string
  readonly template: string
}

interface TemplateFormState {
  readonly templateId: string
  readonly version: string
  readonly templateName: string
  readonly reportType: string
  readonly reviewStatus: string
  readonly variables: readonly VariableRow[]
  readonly sections: readonly SectionRow[]
}

function readStringField(obj: Readonly<Record<string, JsonValue>>, key: string): string {
  const val = obj[key]
  return typeof val === 'string' ? val : ''
}

function readBoolField(obj: Readonly<Record<string, JsonValue>>, key: string): boolean | undefined {
  const val = obj[key]
  return typeof val === 'boolean' ? val : undefined
}

function extractVariables(tpl: AgriServiceTemplateItem): VariableRow[] {
  const requiredSet = new Set(tpl.requiredFields)
  const rows: VariableRow[] = []
  const seen = new Set<string>()
  for (const [key, rawSpec] of Object.entries(tpl.variables)) {
    seen.add(key)
    if (typeof rawSpec === 'object' && rawSpec !== null && !Array.isArray(rawSpec)) {
      const label = readStringField(rawSpec, 'label') || key
      const required = requiredSet.has(key) || readBoolField(rawSpec, 'required') === true
      const rawDef = rawSpec.default
      const defaultValue = typeof rawDef === 'string'
        ? rawDef
        : typeof rawDef === 'number' || typeof rawDef === 'boolean'
          ? String(rawDef)
          : ''
      rows.push({ key, label, required, defaultValue })
    } else {
      rows.push({ key, label: key, required: requiredSet.has(key), defaultValue: '' })
    }
  }
  for (const key of tpl.requiredFields) {
    if (seen.has(key)) continue
    rows.push({ key, label: key, required: true, defaultValue: '' })
  }
  return rows
}

function extractSections(tpl: AgriServiceTemplateItem): SectionRow[] {
  return tpl.sections.map((raw, idx) => ({
    sectionCode: readStringField(raw, 'section_code') || `section_${idx + 1}`,
    title: readStringField(raw, 'title'),
    template: readStringField(raw, 'template'),
  }))
}

function statusBadge(t: SceneT, status: string): { readonly text: string; readonly className: string } {
  if (status === 'effective') return { text: t('gov.tplStatusEffective'), className: css.badgeOk ?? '' }
  if (status === 'draft') return { text: t('gov.tplStatusDraft'), className: css.badgeWarn ?? '' }
  if (status === 'disabled') return { text: t('gov.tplStatusDisabled'), className: css.badgeDanger ?? '' }
  return { text: status, className: '' }
}

function templateToForm(tpl: AgriServiceTemplateItem): TemplateFormState {
  return {
    templateId: tpl.templateId,
    version: tpl.version,
    templateName: tpl.templateName,
    reportType: tpl.reportType,
    reviewStatus: tpl.reviewStatus,
    variables: extractVariables(tpl),
    sections: extractSections(tpl),
  }
}

function emptyCreateForm(): TemplateFormState {
  return {
    templateId: '',
    version: 'v1',
    templateName: '',
    reportType: 'agri_weather_report',
    reviewStatus: 'effective',
    variables: [{ key: 'risk_summary', label: '', required: true, defaultValue: '' }],
    sections: [{ sectionCode: 'overview', title: '', template: '{risk_summary}' }],
  }
}

function validateAndSerializeForm(
  t: SceneT,
  form: TemplateFormState,
  isCreate: boolean,
): {
  readonly error: string | null
  readonly sections: readonly Readonly<Record<string, JsonValue>>[]
  readonly variables: Readonly<Record<string, JsonValue>>
  readonly requiredFields: readonly string[]
} {
  if (form.templateName.trim() === '' || (isCreate && form.reportType.trim() === '')) {
    return { error: t('gov.tplValidationName'), sections: [], variables: {}, requiredFields: [] }
  }
  const seenKeys = new Set<string>()
  const variables: Record<string, JsonValue> = {}
  const requiredFields: string[] = []
  for (const row of form.variables) {
    const key = row.key.trim()
    if (key === '' || seenKeys.has(key)) {
      return { error: t('gov.tplValidationVars'), sections: [], variables: {}, requiredFields: [] }
    }
    seenKeys.add(key)
    const spec: Record<string, JsonValue> = {
      label: row.label.trim() || key,
      required: row.required,
      ...(row.defaultValue.trim() !== '' ? { default: row.defaultValue.trim() } : {}),
    }
    variables[key] = spec
    if (row.required) requiredFields.push(key)
  }
  const sections: Record<string, JsonValue>[] = []
  for (const sec of form.sections) {
    const code = sec.sectionCode.trim()
    const title = sec.title.trim()
    const body = sec.template
    if (code === '' || title === '' || body.trim() === '') {
      return { error: t('gov.tplValidationSections'), sections: [], variables: {}, requiredFields: [] }
    }
    sections.push({ section_code: code, title, template: body })
  }
  if (sections.length === 0) {
    return { error: t('gov.tplValidationSections'), sections: [], variables: {}, requiredFields: [] }
  }
  return { error: null, sections, variables, requiredFields }
}

interface TemplateEditorFieldsProps {
  readonly t: SceneT
  readonly form: TemplateFormState
  readonly isCreate: boolean
  readonly onChange: (updater: (current: TemplateFormState) => TemplateFormState) => void
}

function TemplateEditorFields({ t, form, isCreate, onChange }: TemplateEditorFieldsProps): ReactNode {
  const moveSection = (index: number, delta: -1 | 1): void => {
    const target = index + delta
    if (target < 0 || target >= form.sections.length) return
    onChange((cur) => {
      const next = [...cur.sections]
      const item = next[index]!
      next[index] = next[target]!
      next[target] = item
      return { ...cur, sections: next }
    })
  }

  return (
    <div className={css.col}>
      <div className={css.formGrid}>
        {isCreate ? (
          <>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.tplIdLabel')}</span>
              <input
                type="text"
                data-modal-autofocus=""
                className={css.input}
                aria-label={t('gov.tplIdLabel')}
                value={form.templateId}
                onChange={(event) => { onChange(c => ({ ...c, templateId: event.target.value })) }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.tplVersionLabel')}</span>
              <input
                type="text"
                className={css.input}
                aria-label={t('gov.tplVersionLabel')}
                value={form.version}
                onChange={(event) => { onChange(c => ({ ...c, version: event.target.value })) }}
              />
            </label>
          </>
        ) : null}
        <label className={css.field}>
          <span className={css.fieldLabel}>{t('gov.tplNameLabel')}</span>
          <input
            type="text"
            className={css.input}
            aria-label={t('gov.tplNameLabel')}
            value={form.templateName}
            onChange={(event) => { onChange(c => ({ ...c, templateName: event.target.value })) }}
          />
        </label>
        {isCreate ? (
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.tplReportType')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.tplReportType')}
              value={form.reportType}
              onChange={(event) => { onChange(c => ({ ...c, reportType: event.target.value })) }}
            />
          </label>
        ) : null}
        <label className={css.field}>
          <span className={css.fieldLabel}>{t('gov.tplStatus')}</span>
          <select
            className={css.select}
            aria-label={t('gov.tplStatus')}
            value={form.reviewStatus}
            onChange={(event) => { onChange(c => ({ ...c, reviewStatus: event.target.value })) }}
          >
            <option value="effective">{t('gov.tplStatusEffective')}</option>
            <option value="draft">{t('gov.tplStatusDraft')}</option>
            <option value="disabled">{t('gov.tplStatusDisabled')}</option>
          </select>
        </label>
      </div>

      <div className={css.panelCard}>
        <div className={css.panelHeader}>
          <h4 className={css.panelTitle}>{t('gov.tplVariablesTitle')}</h4>
          <button
            type="button"
            className={css.btn}
            onClick={() => {
              onChange(c => ({
                ...c,
                variables: [...c.variables, { key: '', label: '', required: false, defaultValue: '' }],
              }))
            }}
          >
            {t('gov.tplAddVar')}
          </button>
        </div>
        {form.variables.map((variable, idx) => (
          <div key={idx} className={css.formGrid}>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.tplVarKey')}</span>
              <input
                type="text"
                className={css.input}
                aria-label={`${t('gov.tplVarKey')} #${idx + 1}`}
                value={variable.key}
                onChange={(event) => {
                  const value = event.target.value
                  onChange(c => ({
                    ...c,
                    variables: c.variables.map((v, i) => i === idx ? { ...v, key: value } : v),
                  }))
                }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.tplVarLabel')}</span>
              <input
                type="text"
                className={css.input}
                aria-label={`${t('gov.tplVarLabel')} #${idx + 1}`}
                value={variable.label}
                onChange={(event) => {
                  const value = event.target.value
                  onChange(c => ({
                    ...c,
                    variables: c.variables.map((v, i) => i === idx ? { ...v, label: value } : v),
                  }))
                }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.tplVarDefault')}</span>
              <input
                type="text"
                className={css.input}
                aria-label={`${t('gov.tplVarDefault')} #${idx + 1}`}
                value={variable.defaultValue}
                onChange={(event) => {
                  const value = event.target.value
                  onChange(c => ({
                    ...c,
                    variables: c.variables.map((v, i) => i === idx ? { ...v, defaultValue: value } : v),
                  }))
                }}
              />
            </label>
            <div className={css.actionRow}>
              <label className={css.checkboxRow}>
                <input
                  type="checkbox"
                  checked={variable.required}
                  onChange={(event) => {
                    const checked = event.target.checked
                    onChange(c => ({
                      ...c,
                      variables: c.variables.map((v, i) => i === idx ? { ...v, required: checked } : v),
                    }))
                  }}
                />
                <span>{t('gov.tplVarRequired')}</span>
              </label>
              <button
                type="button"
                className={css.btn}
                onClick={() => {
                  onChange(c => ({
                    ...c,
                    variables: c.variables.filter((_, i) => i !== idx),
                  }))
                }}
              >
                {t('gov.tplRemove')}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className={css.panelCard}>
        <div className={css.panelHeader}>
          <h4 className={css.panelTitle}>{t('gov.tplSectionsTitle')}</h4>
          <button
            type="button"
            className={css.btn}
            onClick={() => {
              onChange(c => ({
                ...c,
                sections: [...c.sections, { sectionCode: '', title: '', template: '' }],
              }))
            }}
          >
            {t('gov.tplAddSection')}
          </button>
        </div>
        {form.sections.map((section, idx) => (
          <div key={idx} className={css.sectionCard}>
            <div className={css.formGrid}>
              <label className={css.field}>
                <span className={css.fieldLabel}>{t('gov.tplSectionCode')}</span>
                <input
                  type="text"
                  className={css.input}
                  aria-label={`${t('gov.tplSectionCode')} #${idx + 1}`}
                  value={section.sectionCode}
                  onChange={(event) => {
                    const value = event.target.value
                    onChange(c => ({
                      ...c,
                      sections: c.sections.map((s, i) => i === idx ? { ...s, sectionCode: value } : s),
                    }))
                  }}
                />
              </label>
              <label className={css.field}>
                <span className={css.fieldLabel}>{t('gov.tplSectionTitle')}</span>
                <input
                  type="text"
                  className={css.input}
                  aria-label={`${t('gov.tplSectionTitle')} #${idx + 1}`}
                  value={section.title}
                  onChange={(event) => {
                    const value = event.target.value
                    onChange(c => ({
                      ...c,
                      sections: c.sections.map((s, i) => i === idx ? { ...s, title: value } : s),
                    }))
                  }}
                />
              </label>
              <label className={`${css.field} ${css.fieldFull}`}>
                <span className={css.fieldLabel}>{t('gov.tplSectionBody')}</span>
                <textarea
                  className={css.textarea}
                  aria-label={`${t('gov.tplSectionBody')} #${idx + 1}`}
                  value={section.template}
                  onChange={(event) => {
                    const value = event.target.value
                    onChange(c => ({
                      ...c,
                      sections: c.sections.map((s, i) => i === idx ? { ...s, template: value } : s),
                    }))
                  }}
                />
              </label>
            </div>
            <div className={css.actionRow}>
              <button type="button" className={css.btn} disabled={idx === 0} onClick={() => { moveSection(idx, -1) }}>
                {t('gov.tplMoveUp')}
              </button>
              <button
                type="button"
                className={css.btn}
                disabled={idx === form.sections.length - 1}
                onClick={() => { moveSection(idx, 1) }}
              >
                {t('gov.tplMoveDown')}
              </button>
              <button
                type="button"
                className={css.btn}
                onClick={() => {
                  onChange(c => ({
                    ...c,
                    sections: c.sections.filter((_, i) => i !== idx),
                  }))
                }}
              >
                {t('gov.tplRemove')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Render the five service product templates configuration & live preview tab.
 * @param props - Locale helper and Host template RPC methods.
 * @returns Service templates configuration view.
 */
export function TemplatesConfigTab({
  t,
  listServiceTemplates,
  createServiceTemplate,
  updateServiceTemplate,
}: GovernanceTabsActions & { readonly t: SceneT }): ReactNode {
  const [templates, setTemplates] = useState<AgriServiceTemplateItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState<TemplateFormState | null>(null)
  const [editError, setEditError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<TemplateFormState>(emptyCreateForm)
  const [createError, setCreateError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const [previewByTemplate, setPreviewByTemplate] = useState<Record<string, Record<string, string>>>({})

  const load = useCallback(async () => {
    if (listServiceTemplates === undefined) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const items = await listServiceTemplates()
      setTemplates(items)
      setSelectedId(current => {
        if (current !== null && items.some(item => item.templateId === current)) return current
        return items[0]?.templateId ?? null
      })
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [listServiceTemplates, t])

  useEffect(() => { void load() }, [load])

  const selectedTemplate = useMemo(
    () => templates.find(item => item.templateId === selectedId) ?? null,
    [selectedId, templates],
  )

  const selectedVariables = useMemo(
    () => (selectedTemplate === null ? [] : extractVariables(selectedTemplate)),
    [selectedTemplate],
  )

  const selectedSections = useMemo(
    () => (selectedTemplate === null ? [] : extractSections(selectedTemplate)),
    [selectedTemplate],
  )

  const effectivePreview = useMemo(() => {
    if (selectedTemplate === null) return {} as Record<string, string>
    const overrides = previewByTemplate[selectedTemplate.templateId] ?? {}
    const resolved: Record<string, string> = {}
    for (const row of selectedVariables) {
      resolved[row.key] = overrides[row.key] ?? row.defaultValue
    }
    return resolved
  }, [previewByTemplate, selectedTemplate, selectedVariables])

  const missingRequired = useMemo(() => {
    return selectedVariables
      .filter(v => v.required && (effectivePreview[v.key] ?? '').trim() === '')
      .map(v => v.key)
  }, [effectivePreview, selectedVariables])

  const startEdit = (): void => {
    if (selectedTemplate === null) return
    setEditForm(templateToForm(selectedTemplate))
    setEditError(null)
    setEditing(true)
  }

  const handleSaveEdit = async (): Promise<void> => {
    if (updateServiceTemplate === undefined || selectedTemplate === null || editForm === null) return
    const validated = validateAndSerializeForm(t, editForm, false)
    if (validated.error !== null) {
      setEditError(validated.error)
      return
    }
    setSaving(true)
    setEditError(null)
    setNotice(null)
    try {
      const updated = await updateServiceTemplate(selectedTemplate.templateId, {
        templateName: editForm.templateName.trim(),
        reviewStatus: editForm.reviewStatus,
        sections: validated.sections,
        variables: validated.variables,
        requiredFields: validated.requiredFields,
      })
      setTemplates(prev => prev.map(item => item.templateId === updated.templateId ? updated : item))
      setEditing(false)
      setNotice(t('gov.tplSaved'))
    } catch (err) {
      setEditError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const handleCreate = async (): Promise<void> => {
    if (createServiceTemplate === undefined) return
    const validated = validateAndSerializeForm(t, createForm, true)
    if (validated.error !== null) {
      setCreateError(validated.error)
      return
    }
    setCreating(true)
    setCreateError(null)
    setNotice(null)
    try {
      const created = await createServiceTemplate({
        ...(createForm.templateId.trim() !== '' ? { templateId: createForm.templateId.trim().toUpperCase() } : {}),
        version: createForm.version.trim() || 'v1',
        templateName: createForm.templateName.trim(),
        reportType: createForm.reportType.trim(),
        reviewStatus: createForm.reviewStatus,
        sections: validated.sections,
        variables: validated.variables,
        requiredFields: validated.requiredFields,
      })
      setTemplates(prev => [...prev, created])
      setSelectedId(created.templateId)
      setEditing(false)
      setEditError(null)
      setCreateOpen(false)
      setCreateForm(emptyCreateForm())
      setNotice(t('gov.tplSaved'))
    } catch (err) {
      setCreateError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className={`${css.col} ${css.splitShell}`}>
      {error !== null ? (
        <div className={css.noticeBar} role="alert">
          <span>{error}</span>
          <button type="button" className={css.btn} onClick={() => { void load() }}>{t('workbench.retry')}</button>
        </div>
      ) : null}

      {notice !== null ? (
        <div className={css.noticeOk} role="status">
          <span>{notice}</span>
          <button type="button" className={css.chip} onClick={() => { setNotice(null) }}>{t('panel.close')}</button>
        </div>
      ) : null}

      <div className={css.splitLayout}>
        <aside className={css.rail}>
          <div className={css.panelHeader}>
            <button type="button" className={css.btn} disabled={loading} onClick={() => { void load() }}>
              {t('knowledge.refresh')}
            </button>
            {createServiceTemplate !== undefined ? (
              <button
                type="button"
                className={`${css.btn} ${css.btnPrimary}`}
                onClick={() => {
                  setCreateForm(emptyCreateForm())
                  setCreateError(null)
                  setCreateOpen(true)
                }}
              >
                {t('gov.tplAdd')}
              </button>
            ) : null}
          </div>

          {loading && templates.length === 0 ? (
            <div className={css.emptyState}>{t('gov.tplLoading')}</div>
          ) : templates.length === 0 ? (
            <div className={css.emptyState}>{t('gov.tplEmpty')}</div>
          ) : templates.map((tpl) => {
            const badge = statusBadge(t, tpl.reviewStatus)
            const selected = tpl.templateId === selectedId
            return (
              <button
                key={tpl.templateId}
                type="button"
                className={selected ? `${css.tplItem} ${css.tplItemSelected}` : css.tplItem}
                onClick={() => {
                  setSelectedId(tpl.templateId)
                  setEditing(false)
                  setEditError(null)
                }}
              >
                <div className={css.panelHeader}>
                  <span className={css.tplName}>{tpl.templateName}</span>
                  <span className={`${css.statusBadge} ${badge.className}`}>{badge.text}</span>
                </div>
                <div className={css.ruleMeta}>
                  <span className={css.mono}>{tpl.templateId} · {tpl.version}</span>
                </div>
                <div className={css.ruleMeta}>
                  <span>{tpl.reportType}</span>
                  <span>
                    {analysisPrompt(t('gov.tplSectionSummary'), {
                      sections: String(tpl.sections.length),
                      required: String(tpl.requiredFields.length),
                    })}
                  </span>
                </div>
              </button>
            )
          })}
        </aside>

        <div className={css.workspace}>
          {selectedTemplate === null ? (
            <div className={css.panelCard}>
              <div className={css.emptyState}>{t('gov.tplSelectHint')}</div>
            </div>
          ) : editing && editForm !== null ? (
            <section className={css.panelCard}>
              <div className={css.panelHeader}>
                <h3 className={css.panelTitle}>
                  {selectedTemplate.templateName} ({selectedTemplate.templateId} · {selectedTemplate.version})
                </h3>
                <div className={css.actionRow}>
                  <button
                    type="button"
                    className={`${css.btn} ${css.btnPrimary}`}
                    disabled={saving}
                    onClick={() => { void handleSaveEdit() }}
                  >
                    {t('gov.saveRule')}
                  </button>
                  <button
                    type="button"
                    className={css.btn}
                    disabled={saving}
                    onClick={() => { setEditing(false) }}
                  >
                    {t('gov.cancelEdit')}
                  </button>
                </div>
              </div>
              {editError !== null ? <div className={css.errorMsg} role="alert">{editError}</div> : null}
              <TemplateEditorFields t={t} form={editForm} isCreate={false} onChange={(updater) => { setEditForm(cur => cur === null ? null : updater(cur)) }} />
            </section>
          ) : (
            <>
              <section className={css.panelCard}>
                <div className={css.panelHeader}>
                  <div className={css.actionRow}>
                    <h3 className={css.panelTitle}>{selectedTemplate.templateName}</h3>
                    <span className={`${css.statusBadge} ${statusBadge(t, selectedTemplate.reviewStatus).className}`}>
                      {statusBadge(t, selectedTemplate.reviewStatus).text}
                    </span>
                  </div>
                  {updateServiceTemplate !== undefined ? (
                    <button type="button" className={css.btn} onClick={startEdit}>
                      {t('gov.tplEdit')}
                    </button>
                  ) : null}
                </div>
                <div className={css.ruleMeta}>
                  <span className={css.mono}>{selectedTemplate.templateId} · {selectedTemplate.version}</span>
                  <span>{t('gov.tplReportType')}: <span className={css.mono}>{selectedTemplate.reportType}</span></span>
                </div>
              </section>

              <section className={css.panelCard}>
                <h4 className={css.panelTitle}>{t('gov.tplVariablesTitle')}</h4>
                <div className={css.tableWrap}>
                  <table className={css.archiveTable}>
                    <thead>
                      <tr>
                        <th>{t('gov.tplVarKey')}</th>
                        <th>{t('gov.tplVarLabel')}</th>
                        <th>{t('gov.tplVarRequired')}</th>
                        <th>{t('gov.tplVarDefault')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedVariables.map(v => (
                        <tr key={v.key}>
                          <td className={css.mono}>{v.key}</td>
                          <td>{v.label}</td>
                          <td>
                            <span className={`${css.statusBadge} ${v.required ? css.badgeWarn : ''}`}>
                              {v.required ? t('gov.tplVarRequired') : t('gov.tplVarOptional')}
                            </span>
                          </td>
                          <td>{v.defaultValue || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className={css.panelCard}>
                <h4 className={css.panelTitle}>{t('gov.tplSectionsTitle')}</h4>
                {selectedSections.map(sec => (
                  <div key={sec.sectionCode} className={css.sectionCard}>
                    <div className={css.panelHeader}>
                      <strong>{sec.title}</strong>
                      <span className={css.mono}>{sec.sectionCode}</span>
                    </div>
                    <pre className={css.previewBody}>{sec.template}</pre>
                  </div>
                ))}
              </section>

              <section className={css.panelCard}>
                <h4 className={css.panelTitle}>{t('gov.tplPreviewTitle')}</h4>
                <div className={css.formGrid}>
                  {selectedVariables.map(v => (
                    <label key={v.key} className={css.field}>
                      <span className={css.fieldLabel}>{v.label} ({v.key})</span>
                      <input
                        type="text"
                        className={css.input}
                        aria-label={`${t('gov.tplPreviewTitle')}: ${v.key}`}
                        placeholder={analysisPrompt(t('gov.tplPreviewPlaceholder'), { field: v.label })}
                        value={effectivePreview[v.key] ?? ''}
                        onChange={(event) => {
                          const val = event.target.value
                          const tid = selectedTemplate.templateId
                          setPreviewByTemplate(prev => ({
                            ...prev,
                            [tid]: { ...(prev[tid] ?? {}), [v.key]: val },
                          }))
                        }}
                      />
                    </label>
                  ))}
                </div>
                {missingRequired.length > 0 ? (
                  <div className={css.diffBox} role="status">
                    {analysisPrompt(t('gov.tplPreviewMissing'), { fields: missingRequired.join(', ') })}
                  </div>
                ) : null}
                {selectedSections.map((sec) => {
                  const rendered = sec.template.replace(/\{(\w+)\}/gu, (slot, name: string) => {
                    const val = effectivePreview[name]
                    return val !== undefined && val.trim() !== '' ? val.trim() : slot
                  })
                  return (
                    <div key={sec.sectionCode} className={css.sectionCard}>
                      <strong>{sec.title}</strong>
                      <p className={css.previewBody}>{rendered}</p>
                    </div>
                  )
                })}
              </section>
            </>
          )}
        </div>
      </div>

      <Modal
        open={createOpen}
        onClose={() => { if (!creating) setCreateOpen(false) }}
        title={t('gov.tplCreateTitle')}
        closeLabel={t('panel.close')}
        footer={(
          <div className={css.modalFooter}>
            <button type="button" className={css.btn} disabled={creating} onClick={() => { setCreateOpen(false) }}>
              {t('gov.cancelEdit')}
            </button>
            <button type="button" className={`${css.btn} ${css.btnPrimary}`} disabled={creating} onClick={() => { void handleCreate() }}>
              {t('gov.saveRule')}
            </button>
          </div>
        )}
      >
        {createError !== null ? (
          <div className={css.noticeBar} role="alert">
            <span>{createError}</span>
          </div>
        ) : null}
        <TemplateEditorFields t={t} form={createForm} isCreate onChange={setCreateForm} />
      </Modal>
    </div>
  )
}
