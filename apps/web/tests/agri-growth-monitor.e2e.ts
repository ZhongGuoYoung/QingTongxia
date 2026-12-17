/** Growth monitoring in a recorded-session workspace keeps evidence and scope visible. */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { describe, expect, it, vi } from 'vitest'
import type { GrowthLine, GrowthMonitor } from '@deepseek-ai/dsh-agri-dashboard'
import {
  assertFixtureInventory, compareOrRefreshGolden, launchWebScaffold,
  seedSession, selectedSessionFixture, webSnapshotMode,
} from './scaffold.ts'
import { newEnglishPage } from './support.ts'

const labels = {
  'module.growthMonitor.navTitle': 'Growth monitoring',
  'growth.date': 'Production date',
  'growth.list': 'Plots',
  'growth.viewFlowering': 'Flowering analysis',
  'growth.floweringTitle': 'Parent flowering and pollination weather check',
  'growth.weatherMissing': 'Weather data unavailable',
  'growth.incomplete': 'Missing data only',
  'growth.viewSpatial': 'Spatial monitor',
}

const ROOT = fileURLToPath(new URL('../../../snapshots', import.meta.url))
const OUTPUT = fileURLToPath(new URL('./expected/agri-growth-monitor', import.meta.url))
const MODE = webSnapshotMode()

function monitor(day: string): GrowthMonitor {
  const line: GrowthLine = {
    current: { stage_code: 'tasseling_silking', stage_name: 'Flowering', source: 'Field observation', determination_method: 'field' },
    intervals: [], handled: false, upcoming: null,
    window: { start: '2026-06-28', end: '2026-07-03', observed: true, start_observed: true, end_observed: true },
  }
  return {
    day, version: 1, stages: { tasseling_silking: 'Flowering' },
    rules: { kind: 'rules', durations: [5, 5, 21, 36, 20, 47, 15], minimum: null, silk: 6, pollen: 4, male_delay: 0, window: 7 },
    permissions: { write: false, configure: false, confirm: false },
    items_by_id: {
      P011: {
        plot_id: 'P011', plot_name: 'Paired observations', town: 'Xiaoba', enterprise: 'Seed company', variety: 'A', area_mu: 100,
        sowing: '2026-04-20', mock: true, land_status: null, female: line, male: line,
        diagnosis: { status: 'good', overlap: 6, difference: 0, suggestion: null },
      },
      P023: {
        plot_id: 'P023', plot_name: 'Missing flowering dates', town: 'Xiaoba', enterprise: 'Seed company', variety: 'B', area_mu: 50,
        sowing: '2026-04-20', mock: true, land_status: null,
        female: { ...line, window: null }, male: { ...line, window: null },
        diagnosis: { status: 'missing', overlap: null, difference: null, suggestion: null },
      },
    },
    reports: [], history: [],
  }
}

describe.skipIf(MODE === 'record')('web e2e: growth monitoring', () => {
  it('shows flowering evidence and retains an explicit plot scope when changing views', async () => {
    const scaffold = await launchWebScaffold({})
    const catalog = vi.spyOn(scaffold.ctx.agriDashboard, 'fetchCatalog').mockResolvedValue({
      plots: [], stations: [], sourceKind: 'mock', datasetVersion: null, traceId: 'growth-test',
    })
    const analysis = vi.spyOn(scaffold.ctx.agriDashboard, 'fetchGrowthFloweringAnalysis').mockImplementation(async query => ({ year: query.year, as_of_day: query.as_of_day, version: '1:test', items_by_id: {} }))
    const growth = vi.spyOn(scaffold.ctx.agriDashboard, 'fetchGrowthMonitor').mockImplementation(async day => monitor(day))
    try {
      const fixture = await selectedSessionFixture(`${ROOT}/session/agri-regional-risk/session.v4.jsonl`)
      await seedSession(scaffold, await readFile(fixture, 'utf8'), 'agri-growth-monitor')
      const browser = await chromium.launch()
      try {
        const page = await newEnglishPage(browser)
        page.setDefaultTimeout(15_000)
        await page.addInitScript(() => { localStorage.setItem('dsh.layout.rightbar-position', 'main') })
        await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
        await page.getByRole('button', { name: 'Toggle AI chats and history', exact: true }).click()
        await page.getByRole('treeitem').first().click()
        await page.getByRole('treeitem').nth(1).click()
        await page.getByRole('button', { name: labels['module.growthMonitor.navTitle'], exact: true }).click()
        await page.getByLabel(labels['growth.date'], { exact: true }).fill('2026-07-01')
        await page.getByRole('button', { name: 'Paired observations', exact: true }).waitFor()
        const output = OUTPUT
        await compareOrRefreshGolden(`${output}/plots.expected.md`, await page.getByRole('region', { name: labels['growth.list'], exact: true }).ariaSnapshot(), MODE)
        await page.getByRole('button', { name: labels['growth.viewFlowering'], exact: true }).click()
        const flower = page.getByRole('region', { name: labels['growth.floweringTitle'], exact: true })
        await flower.getByText(labels['growth.weatherMissing'], { exact: true }).waitFor()
        const bars = await flower.locator('[class*="flowerBarPollen"], [class*="flowerBarSilk"]').evaluateAll(elements => elements.map(el => getComputedStyle(el).backgroundColor))
        expect(bars).toHaveLength(2)
        expect(bars.every(color => color !== 'rgba(0, 0, 0, 0)')).toBe(true)
        expect(bars[0]).not.toBe(bars[1])
        await compareOrRefreshGolden(`${output}/flowering.expected.md`, await flower.ariaSnapshot(), MODE)
        await page.getByLabel(labels['growth.incomplete'], { exact: true }).click()
        await page.getByRole('button', { name: labels['growth.viewSpatial'], exact: true }).click()
        await page.getByRole('button', { name: 'Missing flowering dates', exact: true }).waitFor()
        await page.getByRole('button', { name: 'Remove filter：Selected plot scope · 1', exact: true }).click()
        await page.getByRole('button', { name: 'Paired observations', exact: true }).waitFor()
        await assertFixtureInventory(output, ['plots.expected.md', 'flowering.expected.md'])
      } finally {
        await browser.close()
      }
    } finally {
      catalog.mockRestore()
      growth.mockRestore()
      analysis.mockRestore()
      await scaffold.close()
    }
  })
})
