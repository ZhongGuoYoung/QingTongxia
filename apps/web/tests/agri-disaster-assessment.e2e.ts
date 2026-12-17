/** Recorded-session workbench renders reviewed risks and failed plot coverage from QTX responses. */
import { mkdir, readFile } from 'node:fs/promises'
import z from 'zod'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { describe, expect, it, vi } from 'vitest'
import { assertFixtureInventory, compareOrRefreshGolden, launchWebScaffold, seedSession, selectedSessionFixture, webSnapshotMode } from './scaffold.ts'
import { newEnglishPage } from './support.ts'

const MODE = webSnapshotMode()
const OUTPUT = fileURLToPath(new URL('./expected/agri-disaster-assessment', import.meta.url))
const FIXTURE = fileURLToPath(new URL('./fixtures/agri-disaster/scan-contract.json', import.meta.url))

describe.skipIf(MODE === 'record')('web e2e: disaster assessment', () => {
  it('retains failed plots, renders reviewed levels, and exports the selected town', async () => {
    const responses = z.object({ catalog: z.unknown(), reviewed: z.looseObject({ scan: z.unknown() }) }).parse(JSON.parse(await readFile(FIXTURE, 'utf8')))
    if (MODE === 'refresh') await mkdir(OUTPUT, { recursive: true })
    const fetchOriginal = globalThis.fetch
    const exports: unknown[] = []
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input))
      if (url.origin !== 'http://127.0.0.1:9000') return fetchOriginal(input, init)
      let data: unknown
      switch (url.pathname) {
        case '/api/v1/plots': data = responses.catalog; break
        case '/api/v1/weather/stations': data = []; break
        case '/api/v1/weather/warnings': data = { warnings: [], returned: 0 }; break
        case '/api/v1/risks/scenarios': data = { scenarios: [], returned: 0 }; break
        case '/api/v1/risks/scans': data = { scans: [responses.reviewed.scan], total: 1, returned: 1 }; break
        case '/api/v1/risks/scans/SCAN-FIXTURE': data = responses.reviewed; break
        case '/api/v1/maps/render':
          if (typeof init?.body !== 'string') throw new Error('Expected a JSON map request')
          exports.push(JSON.parse(init.body))
          data = { artifact_id: 'MAP-FIXTURE', style: 'official_report', map_type: 'regional_risk', title: 'Risk map',
            element: 'tem', grid_id: null, assessment_id: null, valid_time: null, issue_time: null,
            width_px: 100, height_px: 100, dpi: 300, boundary_source: 'test', file_sha256: '0'.repeat(64),
            file_size_bytes: 1, image_path: '/api/v1/maps/MAP-FIXTURE/image' }
          break
        case '/api/v1/maps/MAP-FIXTURE/image':
          return new Response(Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==', 'base64')), { headers: { 'Content-Type': 'image/png' } })
        default: throw new Error(`Unexpected disaster fixture request: ${url.pathname}`)
      }
      return Response.json({ success: true, data, evidence: [], trace_id: 'disaster-fixture', error: null, source_kind: 'mock' })
    })
    const scaffold = await launchWebScaffold({
      extraOverlayPath: fileURLToPath(new URL('./pin-browse-picker.overlay.yml', import.meta.url)),
    })
    try {
      const fixture = await selectedSessionFixture(fileURLToPath(new URL('../../../snapshots/session/agri-regional-risk/session.v4.jsonl', import.meta.url)))
      await seedSession(scaffold, await readFile(fixture, 'utf8'), 'agri-disaster-assessment')
      const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}) })
      try {
        const page = await newEnglishPage(browser)
        page.setDefaultTimeout(15_000)
        await page.addInitScript(() => { localStorage.setItem('dsh.layout.rightbar-position', 'main') })
        await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
        await page.getByRole('button', { name: 'Toggle AI chats and history', exact: true }).click()
        await page.getByRole('treeitem').first().click()
        await page.getByRole('treeitem').nth(1).click()
        await page.getByRole('button', { name: 'Disaster assessment', exact: true }).click()
        await page.getByLabel('Batch', { exact: true }).selectOption('SCAN-FIXTURE')
        await page.getByRole('tab', { name: 'Town summary', exact: true }).click()
        const towns = page.getByRole('region', { name: 'Forecast town risk summary', exact: true })
        await towns.getByRole('button', { name: '小坝镇', exact: true }).waitFor()
        await compareOrRefreshGolden(`${OUTPUT}/towns.expected.md`, await towns.ariaSnapshot(), MODE)
        await page.getByLabel('Town', { exact: true }).selectOption('叶盛镇')
        await towns.getByRole('button', { name: 'Export thematic map', exact: true }).click()
        await vi.waitFor(() => { expect(exports).toHaveLength(1) })
        expect(exports[0]).toMatchObject({ assessment_ids: ['ASM-P001-female'], unassessed_plot_ids: [] })
        await page.getByLabel('Town', { exact: true }).selectOption('')
        await page.getByRole('tab', { name: 'Trigger list', exact: true }).click()
        const list = page.getByRole('region', { name: 'Forecast threshold triggers', exact: true })
        await list.getByText('Original rule level: High', { exact: true }).first().waitFor()
        await compareOrRefreshGolden(`${OUTPUT}/reviewed-triggers.expected.md`, await list.ariaSnapshot(), MODE)
        await assertFixtureInventory(OUTPUT, ['towns.expected.md', 'reviewed-triggers.expected.md'])
      } finally { await browser.close() }
    } finally {
      await scaffold.close()
      fetchMock.mockRestore()
    }
  })
})
