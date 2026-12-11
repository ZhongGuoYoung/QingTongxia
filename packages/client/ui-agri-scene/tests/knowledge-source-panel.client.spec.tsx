/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgriKnowledgeAnchorResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { splitKnowledgeCitations } from '../src/client/knowledge-citation.ts'
import { KnowledgeSourcePanel, type KnowledgeSourcePanelInjected } from '../src/client/KnowledgeSourcePanel.tsx'
import { zh, type SceneKey } from '../src/client/locales.ts'

const t = ((key: SceneKey, params?: Readonly<Record<string, string | number>>): string => {
  let out: string = zh[key]
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      out = out.replaceAll(`{${name}}`, String(value))
    }
  }
  return out
}) as ComponentProps<typeof KnowledgeSourcePanel>['t']

const ANCHOR_ONE: AgriKnowledgeAnchorResult = {
  documentId: 'KDOC-1E2CE3ADFE76',
  documentTitle: '制种玉米抽雄期高温防御技术规程',
  documentVersion: 'v2',
  sourceOrg: '青铜峡市气象局',
  isAuthoritative: true,
  chunkId: 'KDOC-1E2CE3ADFE76#c0',
  titlePath: '二、花期调控 / 叶面喷施',
  content: '抽雄后叶面喷施磷酸二氢钾和硼肥，提高花粉活力与结实率。',
  verifiedForActor: 'USR-01',
}

const ANCHOR_TWO: AgriKnowledgeAnchorResult = {
  documentId: 'KDOC-2B9988776655',
  documentTitle: '青铜峡制种玉米历史灾情复盘集',
  documentVersion: 'v1',
  sourceOrg: '自治区农技中心',
  isAuthoritative: false,
  chunkId: 'KDOC-2B9988776655#c3@v1',
  titlePath: '三、大风倒伏处置',
  content: '安排现场调查核实父母本实际进程，倒伏后及时扶正培土。',
  verifiedForActor: 'USR-01',
}

function renderPanel(
  fetchKnowledgeAnchor: ComponentProps<typeof KnowledgeSourcePanel>['fetchKnowledgeAnchor'],
  params?: unknown,
  revision = 1,
) {
  const runtime = {} as Omit<ComponentProps<typeof KnowledgeSourcePanel>, keyof KnowledgeSourcePanelInjected | 't' | 'useTabInfo'>
  const useTabInfo: ComponentProps<typeof KnowledgeSourcePanel>['useTabInfo'] = () => ({
    sidebar: { expanded: true, fullscreen: false },
    panel: { id: 'pane-1' as never, isFloating: false },
    tab: {
      id: 'tab-1' as never,
      kind: 'agri-knowledge-source',
      title: '知识原文',
      contentId: 'agri-knowledge-source',
      visible: true,
      navigation: {
        address: 'agri-knowledge-source',
        params: params as never,
        revision,
      },
      signal: new AbortController().signal,
      actions: {} as never,
    },
  })
  return render(
    <KnowledgeSourcePanel
      {...runtime}
      useTabInfo={useTabInfo}
      fetchKnowledgeAnchor={fetchKnowledgeAnchor}
      t={t}
    />,
  )
}

afterEach(() => {
  cleanup()
})

describe('splitKnowledgeCitations', () => {
  it('returns null when no knowledge citation token appears', () => {
    expect(splitKnowledgeCitations('安排现场调查核实父母本实际进程')).toBeNull()
    expect(splitKnowledgeCitations('普通编号 P023 或 S003')).toBeNull()
  })

  it('extracts single and multiple KDOC citations inside Chinese prose', () => {
    const parts = splitKnowledgeCitations(
      '抽雄后叶面喷施磷酸二氢钾和硼肥（KDOC-1E2CE3ADFE76#c0）；复盘参见 KDOC-2B9988776655#c3@v1。',
    )
    expect(parts).toEqual([
      { kind: 'text', text: '抽雄后叶面喷施磷酸二氢钾和硼肥（' },
      {
        kind: 'citation',
        ref: {
          token: 'KDOC-1E2CE3ADFE76#c0',
          documentId: 'KDOC-1E2CE3ADFE76',
          chunkId: 'KDOC-1E2CE3ADFE76#c0',
        },
      },
      { kind: 'text', text: '）；复盘参见 ' },
      {
        kind: 'citation',
        ref: {
          token: 'KDOC-2B9988776655#c3@v1',
          documentId: 'KDOC-2B9988776655',
          chunkId: 'KDOC-2B9988776655#c3@v1',
        },
      },
      { kind: 'text', text: '。' },
    ])
  })
})

describe('KnowledgeSourcePanel', () => {
  it('renders an empty hint when opened without citation parameters', () => {
    const fetchKnowledgeAnchor = vi.fn(async () => ANCHOR_ONE)
    renderPanel(fetchKnowledgeAnchor, undefined)
    expect(screen.getByText(zh['sourcePanel.empty'])).toBeTruthy()
    expect(fetchKnowledgeAnchor).not.toHaveBeenCalled()
  })

  it('loads and displays passage details, handles retries, and prevents stale overwrites on rapid switches', async () => {
    let resolveFirst: ((value: AgriKnowledgeAnchorResult) => void) | undefined
    const fetchKnowledgeAnchor = vi.fn((documentId: string, chunkId: string) => {
      if (documentId === 'KDOC-1E2CE3ADFE76') {
        return new Promise<AgriKnowledgeAnchorResult>((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve({ ...ANCHOR_TWO, chunkId })
    })

    const { rerender } = renderPanel(fetchKnowledgeAnchor, {
      documentId: 'KDOC-1E2CE3ADFE76',
      chunkId: 'KDOC-1E2CE3ADFE76#c0',
    }, 1)

    expect(screen.getByText(zh['card.anchorLoading'])).toBeTruthy()
    expect(fetchKnowledgeAnchor).toHaveBeenCalledWith('KDOC-1E2CE3ADFE76', 'KDOC-1E2CE3ADFE76#c0')

    // Rapidly switch to second citation before the first settles
    const secondTabInfo: ComponentProps<typeof KnowledgeSourcePanel>['useTabInfo'] = () => ({
      sidebar: { expanded: true, fullscreen: false },
      panel: { id: 'pane-1' as never, isFloating: false },
      tab: {
        id: 'tab-1' as never,
        kind: 'agri-knowledge-source',
        title: '知识原文',
        contentId: 'agri-knowledge-source',
        visible: true,
        navigation: {
          address: 'agri-knowledge-source',
          params: { documentId: 'KDOC-2B9988776655', chunkId: 'KDOC-2B9988776655#c3@v1' },
          revision: 2,
        },
        signal: new AbortController().signal,
        actions: {} as never,
      },
    })
    const runtime = {} as Omit<ComponentProps<typeof KnowledgeSourcePanel>, keyof KnowledgeSourcePanelInjected | 't' | 'useTabInfo'>
    rerender(
      <KnowledgeSourcePanel
        {...runtime}
        useTabInfo={secondTabInfo}
        fetchKnowledgeAnchor={fetchKnowledgeAnchor}
        t={t}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('青铜峡制种玉米历史灾情复盘集')).toBeTruthy()
    })
    expect(screen.getByText(ANCHOR_TWO.content)).toBeTruthy()
    expect(screen.getByText(zh['sourcePanel.unverified'])).toBeTruthy()

    // Resolving the stale first promise must not overwrite the current citation view
    resolveFirst!(ANCHOR_ONE)
    await waitFor(() => {
      expect(screen.getByText('青铜峡制种玉米历史灾情复盘集')).toBeTruthy()
    })
    expect(screen.queryByText('制种玉米抽雄期高温防御技术规程')).toBeNull()

    // Switch back via recent citation chip; verify error then retry recovery
    fetchKnowledgeAnchor
      .mockRejectedValueOnce(new Error('无权访问'))
      .mockResolvedValueOnce(ANCHOR_ONE)

    fireEvent.click(screen.getByRole('button', { name: 'KDOC-1E2CE3ADFE76#c0' }))
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('无权访问')
    })

    fireEvent.click(screen.getByRole('button', { name: zh['workbench.retry'] }))
    await waitFor(() => {
      expect(screen.getByText('制种玉米抽雄期高温防御技术规程')).toBeTruthy()
    })
    expect(screen.getByText(ANCHOR_ONE.content)).toBeTruthy()
    expect(screen.getByText(zh['sourcePanel.authoritative'])).toBeTruthy()
  })
})
