/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { ShellHeaderBar } from '../src/client/ShellHeaderBar.tsx'

const t: TranslateNS<'scene'> = (key) => (key in zh ? zh[key as SceneKey] : key)

afterEach(cleanup)

describe('ShellHeaderBar', () => {
  it('renders only the full platform name in a top banner landmark', () => {
    render(<ShellHeaderBar t={t} />)
    const banner = screen.getByRole('banner', { name: '青铜峡市制种玉米智慧气象服务平台' })
    expect(banner.textContent).toBe('青铜峡市制种玉米智慧气象服务平台')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('青铜峡市制种玉米智慧气象服务平台')
  })
})
