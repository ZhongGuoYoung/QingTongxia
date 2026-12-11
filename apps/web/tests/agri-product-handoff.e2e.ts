/** A saved regional risk map offers report drafting from the completed turn. */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'
import {
  assertFixtureInventory, compareOrRefreshGolden,
  launchWebScaffold, seedSession, selectedSessionFixture, webSnapshotMode,
} from './scaffold.ts'
import { newEnglishPage } from './support.ts'

const ROOT = fileURLToPath(new URL('../../../snapshots', import.meta.url))
const MODE = webSnapshotMode()

describe.skipIf(MODE === 'record')('web e2e: regional risk report handoff', () => {
  it('offers drafting beside the saved map in the completed conversation', async () => {
    const scaffold = await launchWebScaffold({})
    try {
      const fixture = await selectedSessionFixture(`${ROOT}/session/agri-regional-risk/session.v4.jsonl`)
      await seedSession(scaffold, await readFile(fixture, 'utf8'), 'agri-product-handoff')
      const browser = await chromium.launch()
      try {
        const page = await newEnglishPage(browser)
        await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
        await page.getByRole('treeitem').first().click()
        await page.getByRole('treeitem').nth(1).click()
        const action = page.getByRole('button', { name: 'Draft report with map', exact: true })
        await action.waitFor({ timeout: 15_000 })
        const snapshotDir = `${ROOT}/web/agri-product-handoff`
        const view = await action.locator('..').ariaSnapshot()
        expect(view).toContain('Draft report with map')
        await compareOrRefreshGolden(`${snapshotDir}/ui.expected.md`, view, MODE)
        await assertFixtureInventory(snapshotDir, ['ui.expected.md'])
      } finally {
        await browser.close()
      }
    } finally {
      await scaffold.close()
    }
  })
})
