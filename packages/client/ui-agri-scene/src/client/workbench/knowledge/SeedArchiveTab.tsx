/**
 * Seed-corn plot, parent-line, and growth-stage archive governance tab.
 * Supports Excel template/export/import, query-date filtering, search,
 * online plot & growth-stage maintenance, and revision audit history.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type {
  AgriArchiveExcelImportResult,
  AgriGovernanceGrowthStage,
  AgriGovernanceGrowthStagesResult,
  AgriGovernancePlot,
  AgriGrowthStageRevision,
  AgriGrowthTopicItem,
  AgriGrowthTopicResult,
  AgriStationSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { analysisPrompt } from '../../contract/analysis.ts'
import { label as growthLabel } from '../growth/monitor.ts'
import type { SceneKey } from '../../locales.ts'
import type { GovernanceTabsActions, SceneT } from './governance-types.ts'
import css from './GovernanceTabs.module.css'

interface ArchiveRow {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly village: string
  readonly areaMu: number | null
  readonly variety: string | null
  readonly enterpriseName: string | null
  readonly sowingDate: string | null
  readonly expectedHarvestDate: string | null
  readonly primaryStationId: string | null
  readonly stationRelationStatus: string | null
  readonly sowingRatio: string | null
  readonly parentLines: Readonly<Record<string, JsonValue>>
  readonly currentStage: Readonly<Record<string, JsonValue>> | null
  readonly landStatus: string | null
  readonly stageCount: number
}

interface PlotFormState {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly village: string
  readonly areaMu: string
  readonly variety: string
  readonly enterpriseName: string
  readonly sowingDate: string
  readonly expectedHarvestDate: string
  readonly primaryStationId: string
  readonly sowingRatio: string
  readonly femaleParent: string
  readonly maleParent: string
}

interface StageFormState {
  readonly parentRole?: 'female' | 'male' | undefined
  readonly growthRecordId: string
  readonly stagePreset: string
  readonly customStageCode: string
  readonly stageName: string
  readonly startDate: string
  readonly endDate: string
  readonly sourceType: string
  readonly reason: string
}

const STAGE_PRESETS: readonly { readonly code: string; readonly labelKey: SceneKey }[] = [
  { code: 'sowing', labelKey: 'gov.stageSowing' },
  { code: 'emergence', labelKey: 'gov.stageEmergence' },
  { code: 'seedling', labelKey: 'gov.stageSeedling' },
  { code: 'jointing', labelKey: 'gov.stageJointing' },
  { code: 'booting', labelKey: 'gov.stageBooting' },
  { code: 'tasseling_silking', labelKey: 'gov.stageTasseling' },
  { code: 'pollination', labelKey: 'gov.stagePollination' },
  { code: 'grain_filling', labelKey: 'gov.stageFilling' },
  { code: 'maturity', labelKey: 'gov.stageMaturity' },
]

const CUSTOM_PRESET = '__custom__'

const EMPTY_PLOT_FORM: PlotFormState = {
  plotId: '',
  plotName: '',
  town: '',
  village: '',
  areaMu: '',
  variety: '',
  enterpriseName: '',
  sowingDate: '',
  expectedHarvestDate: '',
  primaryStationId: '',
  sowingRatio: '',
  femaleParent: '',
  maleParent: '',
}

function emptyStageForm(t: SceneT): StageFormState {
  return {
    growthRecordId: '',
    stagePreset: 'tasseling_silking',
    customStageCode: '',
    stageName: t('gov.stageTasseling'),
    startDate: '',
    endDate: '',
    sourceType: 'manual_confirmed',
    reason: '',
  }
}

function readString(obj: Readonly<Record<string, JsonValue>> | null | undefined, key: string): string | null {
  if (obj === null || obj === undefined) return null
  const val = obj[key]
  return typeof val === 'string' && val.length > 0 ? val : null
}

function readObject(obj: Readonly<Record<string, JsonValue>> | null | undefined, key: string): Readonly<Record<string, JsonValue>> | null {
  if (obj === null || obj === undefined) return null
  const val = obj[key]
  if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
    return val
  }
  return null
}

function normalizeTopicRevision(raw: Readonly<Record<string, JsonValue>>, index: number): AgriGrowthStageRevision {
  return {
    revisionId: readString(raw, 'revision_id') ?? `rev-${index}`,
    growthRecordId: readString(raw, 'growth_record_id') ?? '',
    plotId: readString(raw, 'plot_id') ?? '',
    action: readString(raw, 'action') ?? 'update',
    beforeSnapshot: readObject(raw, 'before_snapshot'),
    afterSnapshot: readObject(raw, 'after_snapshot'),
    reason: readString(raw, 'reason'),
    actorId: readString(raw, 'actor_id'),
    createdAt: readString(raw, 'created_at'),
  }
}

function formatSnapshotSummary(snap: Readonly<Record<string, JsonValue>> | null): string {
  if (snap === null) return '—'
  const name = readString(snap, 'stage_name') ?? readString(snap, 'stage_code') ?? ''
  const start = readString(snap, 'start_date') ?? ''
  const end = readString(snap, 'end_date') ?? ''
  if (name === '' && start === '') return '—'
  return start !== '' && end !== '' ? `${name} (${start}~${end})` : name
}

function sourceTypeLabel(t: SceneT, sourceType: string): string {
  if (sourceType === 'manual_confirmed') return t('gov.sourceManualConfirmed')
  if (sourceType === 'field_survey') return t('gov.sourceFieldSurvey')
  if (sourceType === 'estimated') return t('gov.sourceEstimated')
  return sourceType
}

function mergeRows(
  topicItems: readonly AgriGrowthTopicItem[],
  fullPlots: readonly AgriGovernancePlot[],
): ArchiveRow[] {
  const byId = new Map<string, AgriGovernancePlot>()
  for (const plot of fullPlots) {
    byId.set(plot.plotId, plot)
  }
  const seen = new Set<string>()
  const rows: ArchiveRow[] = topicItems.map((item) => {
    seen.add(item.plotId)
    const full = byId.get(item.plotId)
    return {
      plotId: item.plotId,
      plotName: full?.plotName ?? item.plotName,
      town: full?.town ?? item.town,
      village: full?.village ?? '',
      areaMu: full?.areaMu ?? null,
      variety: full?.variety ?? item.variety,
      enterpriseName: full?.enterpriseName ?? item.enterpriseName,
      sowingDate: full?.sowingDate ?? item.sowingDate,
      expectedHarvestDate: full?.expectedHarvestDate ?? null,
      primaryStationId: full?.primaryStationId ?? null,
      stationRelationStatus: full?.stationRelationStatus ?? null,
      sowingRatio: full?.sowingRatio ?? item.sowingRatio,
      parentLines: full?.parentLines ?? item.parentLines,
      currentStage: item.currentStage,
      landStatus: item.landStatus ?? null,
      stageCount: item.stageCount,
    }
  })
  for (const plot of fullPlots) {
    if (seen.has(plot.plotId)) continue
    rows.push({
      plotId: plot.plotId,
      plotName: plot.plotName,
      town: plot.town,
      village: plot.village,
      areaMu: plot.areaMu,
      variety: plot.variety,
      enterpriseName: plot.enterpriseName,
      sowingDate: plot.sowingDate,
      expectedHarvestDate: plot.expectedHarvestDate,
      primaryStationId: plot.primaryStationId,
      stationRelationStatus: plot.stationRelationStatus,
      sowingRatio: plot.sowingRatio,
      parentLines: plot.parentLines,
      currentStage: null,
      landStatus: null,
      stageCount: 0,
    })
  }
  return rows
}

/**
 * Render the seed-corn archive & Excel batch import/export tab.
 * @param props - Locale helper and Host governance archive RPC methods.
 * @returns Seed-corn archive governance view.
 */
export function SeedArchiveTab({
  t,
  fetchGrowthTopic,
  listGovernancePlots,
  upsertGovernancePlot,
  listGovernanceGrowthStages,
  upsertGovernanceGrowthStage,
  exportArchiveExcel,
  importArchiveExcel,
  fetchCatalog,
  openPlotRisk,
}: GovernanceTabsActions & { readonly t: SceneT; readonly openPlotRisk?: (plotId: string) => void }): ReactNode {
  const [topic, setTopic] = useState<AgriGrowthTopicResult | null>(null)
  const [fullPlots, setFullPlots] = useState<readonly AgriGovernancePlot[]>([])
  const [queryDate, setQueryDate] = useState('')
  const [search, setSearch] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const [stations, setStations] = useState<readonly AgriStationSummary[]>([])
  const [stationQuery, setStationQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [importResult, setImportResult] = useState<AgriArchiveExcelImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [plotModalMode, setPlotModalMode] = useState<'closed' | 'create' | 'edit'>('closed')
  const [plotForm, setPlotForm] = useState<PlotFormState>(EMPTY_PLOT_FORM)
  const [plotSaving, setPlotSaving] = useState(false)
  const [plotError, setPlotError] = useState<string | null>(null)

  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null)
  const [stagesResult, setStagesResult] = useState<AgriGovernanceGrowthStagesResult | null>(null)
  const [stagesLoading, setStagesLoading] = useState(false)
  const [stagesError, setStagesError] = useState<string | null>(null)

  const [stageFormOpen, setStageFormOpen] = useState(false)
  const [stageForm, setStageForm] = useState<StageFormState>(() => emptyStageForm(t))
  const [stageSaving, setStageSaving] = useState(false)
  const [stageFormError, setStageFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (fetchGrowthTopic === undefined && listGovernancePlots === undefined) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const dateArg = queryDate.trim() === '' ? undefined : queryDate.trim()
      const [topicRes, plotsRes] = await Promise.all([
        fetchGrowthTopic !== undefined ? fetchGrowthTopic(dateArg) : Promise.resolve(null),
        listGovernancePlots !== undefined ? listGovernancePlots() : Promise.resolve<readonly AgriGovernancePlot[]>([]),
      ])
      setTopic(topicRes)
      setFullPlots(plotsRes)
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [fetchGrowthTopic, listGovernancePlots, queryDate, t])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (fetchCatalog === undefined) return
    let active = true
    void fetchCatalog().then(result => { if (active) setStations(result.stations) }, () => { if (active) setStations([]) })
    return () => { active = false }
  }, [fetchCatalog])

  const loadPlotStages = useCallback(async (plotId: string) => {
    if (listGovernanceGrowthStages === undefined) return
    setStagesLoading(true)
    setStagesError(null)
    try {
      setStagesResult(await listGovernanceGrowthStages(plotId))
    } catch (err) {
      setStagesError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    } finally {
      setStagesLoading(false)
    }
  }, [listGovernanceGrowthStages, t])

  useEffect(() => {
    if (selectedPlotId === null) {
      setStagesResult(null)
      setStageFormOpen(false)
      return
    }
    void loadPlotStages(selectedPlotId)
  }, [loadPlotStages, selectedPlotId])

  const mergedRows = useMemo(
    () => mergeRows(topic?.items ?? [], fullPlots),
    [fullPlots, topic?.items],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return mergedRows.filter(row =>
      (!onlyPending || !row.primaryStationId || row.stationRelationStatus === 'pending' || row.currentStage === null && (!row.landStatus || row.landStatus === 'planted')) &&
      (q === '' ||
      [
        row.plotId,
        row.plotName,
        row.town,
        row.village,
        row.variety ?? '',
        row.enterpriseName ?? '',
        row.primaryStationId ?? '',
      ].some(field => field.toLowerCase().includes(q))),
    )
  }, [mergedRows, search, onlyPending])

  const selectedRow = useMemo(
    () => mergedRows.find(row => row.plotId === selectedPlotId) ?? null,
    [mergedRows, selectedPlotId],
  )

  const revisions: readonly AgriGrowthStageRevision[] = useMemo(() => {
    if (selectedPlotId !== null && stagesResult !== null) {
      return stagesResult.revisions
    }
    return (topic?.recentRevisions ?? []).map(normalizeTopicRevision)
  }, [selectedPlotId, stagesResult, topic?.recentRevisions])

  const handleDownload = async (isTemplate: boolean): Promise<void> => {
    if (exportArchiveExcel === undefined) return
    setError(null)
    try {
      const res = await exportArchiveExcel(isTemplate)
      const a = document.createElement('a')
      a.href = res.dataUrl
      a.download = res.filename
      a.click()
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    if (file === undefined || importArchiveExcel === undefined) return
    setError(null)
    setNotice(null)
    try {
      const buf = await file.arrayBuffer()
      const bytes = new Uint8Array(buf)
      let binary = ''
      for (const b of bytes) binary += String.fromCharCode(b)
      const base64 = btoa(binary)
      const res = await importArchiveExcel(file.name, base64)
      setImportResult(res)
      if (res.imported) {
        await load()
        if (selectedPlotId !== null) await loadPlotStages(selectedPlotId)
      }
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    } finally {
      event.target.value = ''
    }
  }

  const openCreatePlotModal = (): void => {
    setStationQuery('')
    setPlotForm(EMPTY_PLOT_FORM)
    setPlotError(null)
    setPlotModalMode('create')
  }

  const openEditPlotModal = (row: ArchiveRow): void => {
    setStationQuery('')
    setPlotForm({
      plotId: row.plotId,
      plotName: row.plotName,
      town: row.town,
      village: row.village,
      areaMu: row.areaMu !== null ? String(row.areaMu) : '',
      variety: row.variety ?? '',
      enterpriseName: row.enterpriseName ?? '',
      sowingDate: row.sowingDate ?? '',
      expectedHarvestDate: row.expectedHarvestDate ?? '',
      primaryStationId: row.primaryStationId ?? '',
      sowingRatio: row.sowingRatio ?? '',
      femaleParent: readString(row.parentLines, 'female_parent') ?? '',
      maleParent: readString(row.parentLines, 'male_parent') ?? '',
    })
    setPlotError(null)
    setPlotModalMode('edit')
  }

  const handleSavePlot = async (): Promise<void> => {
    if (upsertGovernancePlot === undefined) return
    const pid = plotForm.plotId.trim().toUpperCase()
    const pname = plotForm.plotName.trim()
    if (pid === '' || pname === '') {
      setPlotError(t('gov.plotIdRequired'))
      return
    }
    let parsedArea: number | null = null
    if (plotForm.areaMu.trim() !== '') {
      const num = Number(plotForm.areaMu.trim())
      if (!Number.isFinite(num) || num < 0) {
        setPlotError(t('gov.plotAreaInvalid'))
        return
      }
      parsedArea = num
    }
    const sowing = plotForm.sowingDate.trim() || null
    const harvest = plotForm.expectedHarvestDate.trim() || null
    if (sowing !== null && harvest !== null && harvest < sowing) {
      setPlotError(t('gov.plotHarvestBeforeSowing'))
      return
    }
    const parentLines: Record<string, JsonValue> = {}
    if (plotForm.femaleParent.trim() !== '') parentLines.female_parent = plotForm.femaleParent.trim()
    if (plotForm.maleParent.trim() !== '') parentLines.male_parent = plotForm.maleParent.trim()

    setPlotSaving(true)
    setPlotError(null)
    setNotice(null)
    try {
      await upsertGovernancePlot({
        plotId: pid,
        plotName: pname,
        town: plotForm.town.trim(),
        village: plotForm.village.trim(),
        areaMu: parsedArea,
        variety: plotForm.variety.trim() || null,
        enterpriseName: plotForm.enterpriseName.trim() || null,
        sowingDate: sowing,
        expectedHarvestDate: harvest,
        primaryStationId: plotForm.primaryStationId.trim().toUpperCase() || null,
        sowingRatio: plotForm.sowingRatio.trim() || null,
        parentLines,
      })
      setPlotModalMode('closed')
      setNotice(t('gov.plotSaved'))
      await load()
    } catch (err) {
      setPlotError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setPlotSaving(false)
    }
  }

  const openAddStage = (): void => {
    setStageForm(emptyStageForm(t))
    setStageFormError(null)
    setStageFormOpen(true)
  }

  const openEditStage = (stage: AgriGovernanceGrowthStage): void => {
    const matchedPreset = STAGE_PRESETS.some(item => item.code === stage.stageCode)
    setStageForm({
      growthRecordId: stage.growthRecordId,
      parentRole: stage.parentRole,
      stagePreset: matchedPreset ? stage.stageCode : CUSTOM_PRESET,
      customStageCode: matchedPreset ? '' : stage.stageCode,
      stageName: stage.stageName,
      startDate: stage.startDate,
      endDate: stage.endDate,
      sourceType: stage.sourceType,
      reason: '',
    })
    setStageFormError(null)
    setStageFormOpen(true)
  }

  const handleStagePresetChange = (nextPreset: string): void => {
    const presetItem = STAGE_PRESETS.find(item => item.code === nextPreset)
    setStageForm(current => ({
      ...current,
      stagePreset: nextPreset,
      ...(presetItem !== undefined ? { stageName: t(presetItem.labelKey) } : {}),
    }))
  }

  const handleSaveStage = async (): Promise<void> => {
    if (upsertGovernanceGrowthStage === undefined || selectedPlotId === null) return
    const stageCode = stageForm.stagePreset === CUSTOM_PRESET
      ? stageForm.customStageCode.trim()
      : stageForm.stagePreset.trim()
    const stageName = stageForm.stageName.trim()
    const startDate = stageForm.startDate.trim()
    const endDate = stageForm.endDate.trim()
    if (stageCode === '' || stageName === '' || startDate === '' || endDate === '') {
      setStageFormError(t('gov.stageRequiredError'))
      return
    }
    if (endDate < startDate) {
      setStageFormError(t('gov.stageDateOrderError'))
      return
    }
    setStageSaving(true)
    setStageFormError(null)
    setNotice(null)
    try {
      await upsertGovernanceGrowthStage({
        ...(stageForm.growthRecordId !== '' ? { growthRecordId: stageForm.growthRecordId } : {}),
        plotId: selectedPlotId,
        stageCode,
        stageName,
        startDate,
        endDate,
        sourceType: stageForm.sourceType,
        ...(stageForm.parentRole ? { parentRole: stageForm.parentRole } : {}),
        ...(stageForm.reason.trim() !== '' ? { reason: stageForm.reason.trim() } : {}),
      })
      setStageFormOpen(false)
      setNotice(t('gov.stageSaved'))
      await Promise.all([loadPlotStages(selectedPlotId), load()])
    } catch (err) {
      setStageFormError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setStageSaving(false)
    }
  }

  const effectiveQueryDate = queryDate || topic?.queryDate || ''

  return (
    <div className={css.col}>
      <div className={css.toolbarSplit}>
        <div className={css.actionRow}>
          {upsertGovernancePlot !== undefined ? (
            <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={openCreatePlotModal}>
              {t('gov.addPlot')}
            </button>
          ) : null}
          <button type="button" className={css.btn} onClick={() => { void handleDownload(true) }}>{t('gov.excelTemplate')}</button>
          <button type="button" className={css.btn} onClick={() => { void handleDownload(false) }}>{t('gov.excelExport')}</button>
          <label className={css.btn}>
            {t('gov.excelImport')}
            <input type="file" accept=".xlsx" hidden onChange={(event) => { void handleFileChange(event) }} />
          </label>
          <button type="button" className={css.btn} onClick={() => { void load() }}>{t('knowledge.refresh')}</button>
        </div>

        <div className={css.actionRow}>
          <label className={css.inlineField}>
            <span>{t('gov.queryDateLabel')}</span>
            <input
              type="date"
              className={css.input}
              aria-label={t('gov.queryDateLabel')}
              value={effectiveQueryDate}
              onChange={(event) => { setQueryDate(event.target.value) }}
            />
          </label>
          <input
            type="search"
            className={`${css.input} ${css.searchInput}`}
            value={search}
            placeholder={t('gov.searchPlotsPlaceholder')}
            aria-label={t('gov.searchPlotsPlaceholder')}
            onChange={(event) => { setSearch(event.target.value) }}
          />
          <label className={css.checkboxRow}><input type="checkbox" checked={onlyPending}
            onChange={event => setOnlyPending(event.target.checked)} />{t('archive.onlyPending')}</label>
        </div>
      </div>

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

      {importResult !== null ? (
        <div className={importResult.imported ? css.factPre : css.diffBox}>
          <strong>
            {importResult.imported
              ? `${t('gov.importOk')}: ${importResult.plotsUpserted} / ${importResult.stagesUpserted}`
              : `${t('gov.importBlocked')} (${importResult.errors.length})`}
          </strong>
          {importResult.errors.map((e, i) => (
            <div key={i} className={css.errorMsg}>[{e.sheet} #{e.row}] {e.field}: {e.message}</div>
          ))}
        </div>
      ) : null}

      <div className={css.tableWrap}>
        {loading && mergedRows.length === 0 ? (
          <div className={css.emptyState}>{t('gov.archiveLoading')}</div>
        ) : filteredRows.length === 0 ? (
          <div className={css.emptyState}>{t('gov.archiveEmpty')}</div>
        ) : (
          <table className={css.archiveTable}>
            <thead>
              <tr>
                <th>{t('gov.colPlot')}</th>
                <th>{t('gov.colArea')}</th>
                <th>{t('gov.colVariety')}</th>
                <th>{t('gov.colParents')}</th>
                <th>{t('gov.colSowing')}</th>
                <th>{t('gov.colStation')}</th>
                <th>{t('gov.colStage')}</th>
                <th>{t('gov.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((item) => {
                const female = readString(item.parentLines, 'female_parent') ?? ''
                const male = readString(item.parentLines, 'male_parent') ?? ''
                const stageName = readString(item.currentStage, 'stage_name')
                const stageStart = readString(item.currentStage, 'start_date') ?? ''
                const stageEnd = readString(item.currentStage, 'end_date') ?? ''
                const selected = selectedPlotId === item.plotId
                const location = [item.town, item.village].filter(part => part !== '').join(' · ')
                return (
                  <tr key={item.plotId} className={selected ? css.rowSelected : undefined}>
                    <td>
                      <div><strong>{item.plotName}</strong> <span className={css.mono}>({item.plotId})</span></div>
                      {location !== '' ? <div className={css.ruleMeta}>{location}</div> : null}
                    </td>
                    <td>{item.areaMu !== null ? item.areaMu : '—'}</td>
                    <td>
                      <div>{item.variety ?? '—'}</div>
                      {item.enterpriseName ? <div className={css.ruleMeta}>{item.enterpriseName}</div> : null}
                    </td>
                    <td>
                      <div>{item.sowingRatio ?? '—'}</div>
                      {female !== '' || male !== '' ? (
                        <div className={css.ruleMeta}>{female || '—'} / {male || '—'}</div>
                      ) : null}
                    </td>
                    <td>
                      <div>{item.sowingDate ?? '—'}</div>
                      {item.expectedHarvestDate ? (
                        <div className={css.ruleMeta}>{t('gov.colHarvest')}: {item.expectedHarvestDate}</div>
                      ) : null}
                    </td>
                    <td>{stations.find(station => station.stationId === item.primaryStationId)?.stationName ?? item.primaryStationId ?? '—'}
                      {item.stationRelationStatus === 'pending' ? <div className={css.statusBadge}>{t('archive.stationPending')}</div> : null}</td>
                    <td>
                      {stageName !== null ? (
                        <div>{stageName} ({stageStart}~{stageEnd})</div>
                      ) : (
                        <span className={css.statusBadge}>
                          {item.landStatus === 'idle' ? t('gov.landIdle') : growthLabel(t, item.landStatus ?? '—')}
                        </span>
                      )}
                      <div className={css.ruleMeta}>
                        {analysisPrompt(t('gov.stageCountBadge'), { count: String(item.stageCount) })}
                      </div>
                      {!item.primaryStationId ? <div className={css.ruleMeta}>{t('archive.stationMissing')}</div> : null}
                      {item.currentStage === null && (!item.landStatus || item.landStatus === 'planted') ? <div className={css.ruleMeta}>{t('archive.stageMissing')}</div> : null}
                    </td>
                    <td>
                      <div className={css.actionRow}>
                        {upsertGovernancePlot !== undefined ? (
                          <button type="button" className={css.btn} onClick={() => { openEditPlotModal(item) }}>
                            {t('gov.editPlot')}
                          </button>
                        ) : null}
                        {listGovernanceGrowthStages !== undefined ? (
                          <button
                            type="button"
                            className={selected ? `${css.btn} ${css.btnPrimary}` : css.btn}
                            onClick={() => { setSelectedPlotId(current => current === item.plotId ? null : item.plotId) }}
                          >
                            {t('gov.manageStages')}
                          </button>
                        ) : null}
                        {openPlotRisk !== undefined ? <button type="button" className={css.btn}
                          onClick={() => openPlotRisk(item.plotId)}>{t('archive.viewRisk')}</button> : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {selectedPlotId !== null && selectedRow !== null ? (
        <section className={css.panelCard}>
          <div className={css.panelHeader}>
            <h3 className={css.panelTitle}>
              {analysisPrompt(t('gov.stagesPanelTitle'), {
                plot: `${selectedRow.plotName} (${selectedRow.plotId})`,
              })}
            </h3>
            <div className={css.actionRow}>
              {upsertGovernanceGrowthStage !== undefined ? (
                <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={openAddStage}>
                  {t('gov.addStage')}
                </button>
              ) : null}
              <button type="button" className={css.btn} onClick={() => { setSelectedPlotId(null) }}>
                {t('panel.close')}
              </button>
            </div>
          </div>

          {stagesError !== null ? <div className={css.errorMsg} role="alert">{stagesError}</div> : null}

          {stageFormOpen ? (
            <div className={css.factPre}>
              <div className={css.formGrid}>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('growth.parent')}</span>
                  <select className={css.select} disabled={Boolean(stageForm.growthRecordId)}
                    value={stageForm.parentRole ?? 'plot'} onChange={e => {
                      const value = e.target.value
                      setStageForm(c => ({ ...c, parentRole: value === 'male' || value === 'female' ? value : undefined }))
                    }}>
                    {(['plot', 'female', 'male'] as const).map(k => <option key={k} value={k}>{growthLabel(t, k)}</option>)}
                  </select>
                </label>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('gov.stageCodeLabel')}</span>
                  <select
                    className={css.select}
                    aria-label={t('gov.stageCodeLabel')}
                    value={stageForm.stagePreset}
                    onChange={(event) => { handleStagePresetChange(event.target.value) }}
                  >
                    {STAGE_PRESETS.map(preset => (
                      <option key={preset.code} value={preset.code}>{t(preset.labelKey)} ({preset.code})</option>
                    ))}
                    <option value={CUSTOM_PRESET}>{t('gov.stageCustomCode')}</option>
                  </select>
                </label>
                {stageForm.stagePreset === CUSTOM_PRESET ? (
                  <label className={css.field}>
                    <span className={css.fieldLabel}>{t('gov.stageCustomCode')}</span>
                    <input
                      type="text"
                      className={css.input}
                      value={stageForm.customStageCode}
                      onChange={(event) => { setStageForm(c => ({ ...c, customStageCode: event.target.value })) }}
                    />
                  </label>
                ) : null}
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('gov.stageNameLabel')}</span>
                  <input
                    type="text"
                    className={css.input}
                    aria-label={t('gov.stageNameLabel')}
                    value={stageForm.stageName}
                    onChange={(event) => { setStageForm(c => ({ ...c, stageName: event.target.value })) }}
                  />
                </label>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('gov.stageStartLabel')}</span>
                  <input
                    type="date"
                    className={css.input}
                    aria-label={t('gov.stageStartLabel')}
                    value={stageForm.startDate}
                    onChange={(event) => { setStageForm(c => ({ ...c, startDate: event.target.value })) }}
                  />
                </label>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('gov.stageEndLabel')}</span>
                  <input
                    type="date"
                    className={css.input}
                    aria-label={t('gov.stageEndLabel')}
                    value={stageForm.endDate}
                    onChange={(event) => { setStageForm(c => ({ ...c, endDate: event.target.value })) }}
                  />
                </label>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('gov.stageSourceLabel')}</span>
                  <select
                    className={css.select}
                    aria-label={t('gov.stageSourceLabel')}
                    value={stageForm.sourceType}
                    onChange={(event) => { setStageForm(c => ({ ...c, sourceType: event.target.value })) }}
                  >
                    <option value="manual_confirmed">{t('gov.sourceManualConfirmed')}</option>
                    <option value="field_survey">{t('gov.sourceFieldSurvey')}</option>
                    <option value="estimated">{t('gov.sourceEstimated')}</option>
                  </select>
                </label>
                <label className={`${css.field} ${css.fieldFull}`}>
                  <span className={css.fieldLabel}>{t('gov.stageReasonLabel')}</span>
                  <input
                    type="text"
                    className={css.input}
                    aria-label={t('gov.stageReasonLabel')}
                    value={stageForm.reason}
                    onChange={(event) => { setStageForm(c => ({ ...c, reason: event.target.value })) }}
                  />
                </label>
              </div>
              {stageFormError !== null ? <div className={css.errorMsg} role="alert">{stageFormError}</div> : null}
              <div className={css.actionRow}>
                <button
                  type="button"
                  className={`${css.btn} ${css.btnPrimary}`}
                  disabled={stageSaving}
                  onClick={() => { void handleSaveStage() }}
                >
                  {t('gov.saveRule')}
                </button>
                <button
                  type="button"
                  className={css.btn}
                  disabled={stageSaving}
                  onClick={() => { setStageFormOpen(false) }}
                >
                  {t('gov.cancelEdit')}
                </button>
              </div>
            </div>
          ) : null}

          {stagesLoading && stagesResult === null ? (
            <div className={css.loadingRow}>{t('gov.stagesLoading')}</div>
          ) : stagesResult === null || stagesResult.stages.length === 0 ? (
            <div className={css.emptyState}>{t('gov.stagesEmpty')}</div>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.archiveTable}>
                <thead>
                  <tr>
                    <th>{t('gov.stageNameLabel')}</th>
                    <th>{t('gov.stageStartLabel')}</th>
                    <th>{t('gov.stageEndLabel')}</th>
                    <th>{t('gov.stageSourceLabel')}</th>
                    <th>{t('gov.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stagesResult.stages.map(stage => (
                    <tr key={stage.growthRecordId}>
                      <td>
                        {growthLabel(t, stage.parentRole ?? 'plot')} · <strong>{stage.stageName}</strong>{' '}
                        <span className={css.mono}>({stage.stageCode})</span>
                      </td>
                      <td className={css.mono}>{stage.startDate}</td>
                      <td className={css.mono}>{stage.endDate}</td>
                      <td>{sourceTypeLabel(t, stage.sourceType)}</td>
                      <td>
                        {upsertGovernanceGrowthStage !== undefined ? (
                          <button type="button" className={css.btn} onClick={() => { openEditStage(stage) }}>
                            {t('gov.editStage')}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <section className={css.panelCard}>
        <div className={css.panelHeader}>
          <h3 className={css.panelTitle}>{t('gov.revisionsTitle')}</h3>
        </div>
        {revisions.length === 0 ? (
          <div className={css.emptyState}>{t('gov.revisionsEmpty')}</div>
        ) : (
          <ul className={css.revList}>
            {revisions.map((rev) => (
              <li key={rev.revisionId} className={css.revRow}>
                <span className={`${css.statusBadge} ${rev.action === 'create' ? css.badgeOk : css.badgeWarn}`}>
                  {rev.action === 'create' ? t('gov.revActionCreate') : t('gov.revActionUpdate')}
                </span>
                <span className={css.mono}>{rev.plotId}</span>
                <span>{formatSnapshotSummary(rev.beforeSnapshot)} → {formatSnapshotSummary(rev.afterSnapshot)}</span>
                {rev.reason ? <span className={css.ruleMeta}>{rev.reason}</span> : null}
                {rev.actorId ? <span className={css.mono}>{rev.actorId}</span> : null}
                {rev.createdAt ? <span className={css.mono}>{rev.createdAt.slice(0, 19).replace('T', ' ')}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={plotModalMode !== 'closed'}
        onClose={() => { if (!plotSaving) setPlotModalMode('closed') }}
        title={plotModalMode === 'edit' ? t('gov.plotModalEditTitle') : t('gov.plotModalCreateTitle')}
        closeLabel={t('panel.close')}
        footer={(
          <div className={css.modalFooter}>
            <button type="button" className={css.btn} disabled={plotSaving} onClick={() => { setPlotModalMode('closed') }}>
              {t('gov.cancelEdit')}
            </button>
            <button type="button" className={`${css.btn} ${css.btnPrimary}`} disabled={plotSaving} onClick={() => { void handleSavePlot() }}>
              {t('gov.saveRule')}
            </button>
          </div>
        )}
      >
        <div className={css.formGrid}>
          {plotError !== null ? (
            <div className={`${css.noticeBar} ${css.fieldFull}`} role="alert">
              <span>{plotError}</span>
            </div>
          ) : null}
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.plotIdLabel')}</span>
            <input
              type="text"
              data-modal-autofocus=""
              className={css.input}
              aria-label={t('gov.plotIdLabel')}
              disabled={plotModalMode === 'edit'}
              value={plotForm.plotId}
              onChange={(event) => { setPlotForm(c => ({ ...c, plotId: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.plotNameLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.plotNameLabel')}
              value={plotForm.plotName}
              onChange={(event) => { setPlotForm(c => ({ ...c, plotName: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.townLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.townLabel')}
              value={plotForm.town}
              onChange={(event) => { setPlotForm(c => ({ ...c, town: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.villageLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.villageLabel')}
              value={plotForm.village}
              onChange={(event) => { setPlotForm(c => ({ ...c, village: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.areaMuLabel')}</span>
            <input
              type="number"
              min={0}
              step="0.1"
              className={css.input}
              aria-label={t('gov.areaMuLabel')}
              value={plotForm.areaMu}
              onChange={(event) => { setPlotForm(c => ({ ...c, areaMu: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.varietyLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.varietyLabel')}
              value={plotForm.variety}
              onChange={(event) => { setPlotForm(c => ({ ...c, variety: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.enterpriseLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.enterpriseLabel')}
              value={plotForm.enterpriseName}
              onChange={(event) => { setPlotForm(c => ({ ...c, enterpriseName: event.target.value })) }}
            />
          </label>
          <div className={css.field}>
            <span className={css.fieldLabel}>{t('gov.primaryStationLabel')}</span>
            <input type="search" className={css.input} value={stationQuery}
              aria-label={t('archive.searchStation')} placeholder={t('archive.searchStation')}
              onChange={event => setStationQuery(event.target.value)} />
            <select className={css.select} aria-label={t('gov.primaryStationLabel')}
              value={plotForm.primaryStationId} onChange={event => setPlotForm(c => ({ ...c, primaryStationId: event.target.value }))}>
              <option value="">{t('archive.stationUnselected')}</option>
              {plotForm.primaryStationId !== '' && !stations.some(item => item.stationId === plotForm.primaryStationId)
                ? <option value={plotForm.primaryStationId}>{t('archive.unknownStation', { id: plotForm.primaryStationId })}</option> : null}
              {stations.filter(station => station.stationId === plotForm.primaryStationId || `${station.stationName} ${station.stationId}`.toLowerCase().includes(stationQuery.toLowerCase()))
                .map(station => <option key={station.stationId} value={station.stationId}>{station.stationName} ({station.stationId})</option>)}
            </select>
          </div>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.sowingDateLabel')}</span>
            <input
              type="date"
              className={css.input}
              aria-label={t('gov.sowingDateLabel')}
              value={plotForm.sowingDate}
              onChange={(event) => { setPlotForm(c => ({ ...c, sowingDate: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.harvestDateLabel')}</span>
            <input
              type="date"
              className={css.input}
              aria-label={t('gov.harvestDateLabel')}
              value={plotForm.expectedHarvestDate}
              onChange={(event) => { setPlotForm(c => ({ ...c, expectedHarvestDate: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.sowingRatioLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.sowingRatioLabel')}
              value={plotForm.sowingRatio}
              onChange={(event) => { setPlotForm(c => ({ ...c, sowingRatio: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.femaleParentLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.femaleParentLabel')}
              value={plotForm.femaleParent}
              onChange={(event) => { setPlotForm(c => ({ ...c, femaleParent: event.target.value })) }}
            />
          </label>
          <label className={css.field}>
            <span className={css.fieldLabel}>{t('gov.maleParentLabel')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('gov.maleParentLabel')}
              value={plotForm.maleParent}
              onChange={(event) => { setPlotForm(c => ({ ...c, maleParent: event.target.value })) }}
            />
          </label>
        </div>
      </Modal>
    </div>
  )
}
