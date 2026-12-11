/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgriThematicMapArtifact, AgriThematicMapImageResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { ToolArgs, ToolResultNode } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { RiskMapResultCard } from '../src/client/RiskMapToolCard.tsx'

const t = ((key: SceneKey): string => zh[key]) as ComponentProps<typeof RiskMapResultCard>['t']

function timeseriesBlock(): ToolResultNode {
  return {
    kind: 'tool-result',
    seq: 1,
    time: 0,
    callId: 'call-1',
    name: 'render_agri_thematic_map',
    args: {} as ToolArgs,
    call: null,
    callTime: null,
    content: [],
    isError: false,
    subCalls: [],
    meta: {
      type: 'ui_actions',
      message: 'P035 气温过程图',
      ui_actions: [{
        type: 'map_artifact.render',
        payload: {
          artifactId: 'MAP-1',
          style: 'official_report',
          title: 'P035 气温过程图',
          element: 'tem_ots',
          mapType: 'element_timeseries',
          plotId: 'P035',
          hours: 72,
        },
      }],
      datasets: {},
    },
  }
}

const IMAGE = { artifactId: 'MAP-1', dataUrl: 'data:image/png;base64,AAA', filename: 'map.png' } as AgriThematicMapImageResult

afterEach(() => {
  cleanup()
})

describe('RiskMapResultCard style switch', () => {
  it('keeps an element_timeseries process chart when switching style', async () => {
    const renderThematicMap = vi.fn(async (): Promise<AgriThematicMapArtifact> => ({
      artifactId: 'MAP-2',
      style: 'enterprise_brief',
      mapType: 'element_timeseries',
      title: 'P035 气温过程图',
      element: 'tem_ots',
      assessmentId: null,
    } as AgriThematicMapArtifact))
    render(
      <RiskMapResultCard
        block={timeseriesBlock()}
        callId="call-1"
        t={t}
        dispatchUiMeta={vi.fn()}
        fetchThematicMapImage={vi.fn(async () => IMAGE)}
        renderThematicMap={renderThematicMap}
        fetchKnowledgeAnchor={vi.fn()}
        submitQaFeedback={vi.fn()}
        createQaManualTicket={vi.fn()}
        dispatchInitial={false}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: zh['card.switchEnterprise'] })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: zh['card.switchEnterprise'] }))
    await waitFor(() => {
      expect(renderThematicMap).toHaveBeenCalled()
    })
    expect(renderThematicMap.mock.calls[0]).toEqual([
      'enterprise_brief', undefined, 'P035 气温过程图', 'tem_ots', undefined, 'element_timeseries', 'P035', 72,
    ])
  })
})
