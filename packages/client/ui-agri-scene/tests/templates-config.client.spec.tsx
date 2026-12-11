/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriServiceTemplateCreateRequest,
  AgriServiceTemplateItem,
  AgriServiceTemplatePatchRequest,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { TemplatesConfigTab } from '../src/client/workbench/knowledge/TemplatesConfigTab.tsx'

const t = ((key: SceneKey): string => zh[key]) as ComponentProps<typeof TemplatesConfigTab>['t']

const TPL_REPORT: AgriServiceTemplateItem = {
  templateId: 'TPL-AGRI-REPORT',
  version: 'v1',
  templateName: '农业气象专报',
  reportType: 'agri_weather_report',
  requiredFields: ['plot_name', 'risk_summary'],
  variables: {
    plot_name: { label: '基地名称', required: true },
    risk_summary: { label: '风险结论', required: true },
    issue_org: { label: '制作单位', required: false, default: '青铜峡市气象局' },
  },
  sections: [
    { section_code: 'overview', title: '一、综合情况', template: '{issue_org}针对{plot_name}发布：{risk_summary}' },
  ],
  reviewRequired: true,
  reviewStatus: 'effective',
}

afterEach(() => {
  cleanup()
})

describe('TemplatesConfigTab', () => {
  it('renders variable dictionary, section templates, and live preview with missing-field warning', async () => {
    render(
      <TemplatesConfigTab
        t={t}
        listServiceTemplates={vi.fn(async () => [TPL_REPORT])}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '农业气象专报' })).toBeTruthy()
    })
    expect(screen.getByText('基地名称')).toBeTruthy()
    expect(screen.getByText('青铜峡市气象局')).toBeTruthy()
    expect(screen.getByText('缺少必填变量，生成将被阻断：plot_name, risk_summary')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('变量试填与预览: plot_name'), { target: { value: '广武镇P001' } })
    fireEvent.change(screen.getByLabelText('变量试填与预览: risk_summary'), { target: { value: '高温中风险' } })

    expect(screen.queryByText(/缺少必填变量/)).toBeNull()
    expect(screen.getByText('青铜峡市气象局针对广武镇P001发布：高温中风险')).toBeTruthy()
  })

  it('edits an existing template and saves changes via updateServiceTemplate', async () => {
    const updateServiceTemplate = vi.fn(
      async (templateId: string, patch: AgriServiceTemplatePatchRequest): Promise<AgriServiceTemplateItem> => ({
        ...TPL_REPORT,
        templateId,
        templateName: patch.templateName ?? TPL_REPORT.templateName,
        reviewStatus: patch.reviewStatus ?? TPL_REPORT.reviewStatus,
        sections: patch.sections ?? TPL_REPORT.sections,
        variables: patch.variables ?? TPL_REPORT.variables,
        requiredFields: patch.requiredFields ?? TPL_REPORT.requiredFields,
      }),
    )

    render(
      <TemplatesConfigTab
        t={t}
        listServiceTemplates={vi.fn(async () => [TPL_REPORT])}
        updateServiceTemplate={updateServiceTemplate}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '编辑模板' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '编辑模板' }))

    fireEvent.change(screen.getByLabelText('模板名称'), { target: { value: '农业气象专报（修订）' } })
    fireEvent.change(screen.getByLabelText('章节模板正文 #1'), {
      target: { value: '{plot_name}最新研判：{risk_summary}' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(updateServiceTemplate).toHaveBeenCalledWith('TPL-AGRI-REPORT', expect.objectContaining({
        templateName: '农业气象专报（修订）',
        requiredFields: ['plot_name', 'risk_summary'],
        sections: [{ section_code: 'overview', title: '一、综合情况', template: '{plot_name}最新研判：{risk_summary}' }],
      }))
    })
    await waitFor(() => {
      expect(screen.getByText('服务产品模板已保存')).toBeTruthy()
      expect(screen.getByRole('heading', { name: '农业气象专报（修订）' })).toBeTruthy()
    })
  })

  it('validates and creates a new service template via createServiceTemplate', async () => {
    const createServiceTemplate = vi.fn(
      async (payload: AgriServiceTemplateCreateRequest): Promise<AgriServiceTemplateItem> => ({
        templateId: payload.templateId ?? 'TPL-NEW-01',
        version: payload.version ?? 'v1',
        templateName: payload.templateName,
        reportType: payload.reportType,
        requiredFields: payload.requiredFields,
        variables: payload.variables,
        sections: payload.sections,
        reviewRequired: true,
        reviewStatus: payload.reviewStatus ?? 'effective',
      }),
    )

    render(
      <TemplatesConfigTab
        t={t}
        listServiceTemplates={vi.fn(async () => [TPL_REPORT])}
        createServiceTemplate={createServiceTemplate}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '新建模板' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '新建模板' }))

    // Empty name triggers validation
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(screen.getByText('请填写模板名称和产品类型')).toBeTruthy()
    expect(createServiceTemplate).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('模板编号（可选，留空自动生成）'), { target: { value: 'tpl-custom' } })
    fireEvent.change(screen.getByLabelText('模板名称'), { target: { value: '苗期冷害专报' } })
    fireEvent.change(screen.getByLabelText('章节标题 #1'), { target: { value: '一、冷害提示' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(createServiceTemplate).toHaveBeenCalledWith(expect.objectContaining({
        templateId: 'TPL-CUSTOM',
        templateName: '苗期冷害专报',
        reportType: 'agri_weather_report',
        requiredFields: ['risk_summary'],
      }))
    })
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '苗期冷害专报' })).toBeTruthy()
    })
  })
})
