/** Scene plugin copy: tool rows, panel, weather dock, chart labels. */
export const NS = 'scene'

export type SceneKey =
  | 'row.title'
  | 'row.weatherTitle'
  | 'row.unknown'
  | 'panel.title'
  | 'panel.guideDescription'
  | 'panel.cesiumMissing'
  | 'panel.status'
  | 'panel.idle'
  | 'panel.weatherTitle'
  | 'panel.noData'
  | 'panel.offline'
  | 'panel.close'
  | 'panel.expand'
  | 'panel.analyze'
  | 'panel.analyzing'
  | 'panel.analyzeFailed'
  | 'panel.analyzePrompt'
  | 'panel.metricSeparator'
  | 'panel.noteLabel'
  | 'panel.simulatedData'
  | 'panel.ruleVersion'
  | 'panel.observedAt'
  | 'panel.snapshotAt'
  | 'panel.observationRange'
  | 'panel.visibleMetrics'
  | 'panel.riskSummary'
  | 'panel.noRisk'
  | 'panel.threshold'
  | 'panel.maximum'
  | 'panel.minimum'
  | 'panel.triggeredAt'
  | 'panel.demoDisclaimer'
  | 'panel.dataReady'
  | 'panel.reportTitle'
  | 'panel.reportMock'
  | 'panel.reportReview'
  | 'panel.reportIssuedAt'
  | 'panel.reportWindow'
  | 'panel.reportSources'
  | 'panel.reportInvalid'
  | 'panel.stationLegend'
  | 'status.normal'
  | 'status.warning'
  | 'status.danger'
  | 'status.offline'
  | 'baseMap.label'
  | 'baseMap.satellite'
  | 'baseMap.street'
  | 'baseMap.dark'
  | 'baseMap.terrain'
  | 'metric.temperature'
  | 'metric.humidity'
  | 'metric.windSpeed'
  | 'metric.precipitation'
  | 'metric.soilMoisture'
  | 'table.station'
  | 'table.type'
  | 'table.current'
  | 'table.threshold'
  | 'table.time'

export const en: Record<SceneKey, string> = {
  'row.title': 'Scene',
  'row.weatherTitle': 'Weather',
  'row.unknown': 'Unknown action',
  'panel.title': '3D Scene',
  'panel.guideDescription': 'Open the 3D scene panel and drive Cesium/ECharts through the agricultural service tools.',
  'panel.cesiumMissing': 'Cesium is not loaded. Add the Cesium script to the host page to enable the 3D view.',
  'panel.status': 'Latest:',
  'panel.idle': 'idle',
  'panel.weatherTitle': 'Weather charts',
  'panel.noData': 'No chart data for the latest tool result.',
  'panel.offline': 'This station is offline — no readings to show.',
  'panel.close': 'Close',
  'panel.expand': 'Expand / collapse',
  'panel.analyze': 'Analyze in chat',
  'panel.analyzing': 'Analyzing…',
  'panel.analyzeFailed': 'Could not reach the session.',
  'panel.analyzePrompt': 'Analyze the {metrics} readings of {station} over the past 24 hours and give farming advice.',
  'panel.metricSeparator': ', ',
  'panel.noteLabel': 'Analysis',
  'panel.simulatedData': 'Simulated data',
  'panel.ruleVersion': 'Rule version',
  'panel.observedAt': 'Observed at',
  'panel.snapshotAt': 'Catalog snapshot',
  'panel.observationRange': 'Observation range',
  'panel.visibleMetrics': 'Metrics',
  'panel.riskSummary': 'Risk summary',
  'panel.noRisk': 'No demonstration threshold was triggered in this period.',
  'panel.threshold': 'Threshold',
  'panel.maximum': 'Period maximum',
  'panel.minimum': 'Period minimum',
  'panel.triggeredAt': 'Triggered at',
  'panel.demoDisclaimer': 'Based on simulated data and demonstration rules; for system testing only.',
  'panel.dataReady': 'Scene data ready',
  'panel.reportTitle': 'Weather service report draft',
  'panel.reportMock': 'Simulated data',
  'panel.reportReview': 'Human review required',
  'panel.reportIssuedAt': 'Issued',
  'panel.reportWindow': 'Forecast window',
  'panel.reportSources': 'Traceable sources',
  'panel.reportInvalid': 'The report result is incomplete and cannot be displayed.',
  'panel.stationLegend': 'Station status',
  'status.normal': 'Normal',
  'status.warning': 'Warning',
  'status.danger': 'Danger',
  'status.offline': 'Offline',
  'baseMap.label': 'Base map',
  'baseMap.satellite': 'Satellite',
  'baseMap.street': 'Street',
  'baseMap.dark': 'Dark',
  'baseMap.terrain': 'Terrain',
  'metric.temperature': 'Temperature',
  'metric.humidity': 'Humidity',
  'metric.windSpeed': 'Wind speed',
  'metric.precipitation': 'Precipitation',
  'metric.soilMoisture': 'Soil moisture',
  'table.station': 'Station',
  'table.type': 'Alert',
  'table.current': 'Current',
  'table.threshold': 'Threshold',
  'table.time': 'Time',
}

export const zh: Record<SceneKey, string> = {
  'row.title': '场景',
  'row.weatherTitle': '气象',
  'row.unknown': '未知操作',
  'panel.title': '三维场景',
  'panel.guideDescription': '打开三维场景面板，通过农业气象服务工具调用驱动 Cesium 与 ECharts。',
  'panel.cesiumMissing': 'Cesium 未加载。请在宿主页面引入 Cesium 脚本以启用三维视图。',
  'panel.status': '最近：',
  'panel.idle': '空闲',
  'panel.weatherTitle': '气象图表',
  'panel.noData': '暂无图表数据。',
  'panel.offline': '该站设备离线，暂无观测数据。',
  'panel.close': '关闭',
  'panel.expand': '展开 / 折叠',
  'panel.analyze': '深入分析',
  'panel.analyzing': '分析中…',
  'panel.analyzeFailed': '未能连接会话。',
  'panel.analyzePrompt': '分析 {station} 过去24小时的{metrics}情况，并给出农事建议。',
  'panel.metricSeparator': '、',
  'panel.noteLabel': '分析',
  'panel.simulatedData': '模拟数据',
  'panel.ruleVersion': '规则版本',
  'panel.observedAt': '观测时间',
  'panel.snapshotAt': '总览模拟时刻',
  'panel.observationRange': '观测时段',
  'panel.visibleMetrics': '显示指标',
  'panel.riskSummary': '站点风险摘要',
  'panel.noRisk': '本时段未触发演示阈值。',
  'panel.threshold': '阈值',
  'panel.maximum': '时段最大值',
  'panel.minimum': '时段最小值',
  'panel.triggeredAt': '触发时间',
  'panel.demoDisclaimer': '本结果基于模拟数据和演示规则，仅用于系统功能测试。',
  'panel.dataReady': '场景数据已就绪',
  'panel.reportTitle': '气象服务专报初稿',
  'panel.reportMock': '模拟数据',
  'panel.reportReview': '需人工审核',
  'panel.reportIssuedAt': '起报时间',
  'panel.reportWindow': '预报时效',
  'panel.reportSources': '数据与规则来源',
  'panel.reportInvalid': '专报结果不完整，无法展示',
  'panel.stationLegend': '站点状态',
  'status.normal': '正常',
  'status.warning': '预警',
  'status.danger': '危险',
  'status.offline': '离线',
  'baseMap.label': '底图',
  'baseMap.satellite': '卫星影像',
  'baseMap.street': '街道地图',
  'baseMap.dark': '深色地图',
  'baseMap.terrain': '地形图',
  'metric.temperature': '气温',
  'metric.humidity': '相对湿度',
  'metric.windSpeed': '风速',
  'metric.precipitation': '降水量',
  'metric.soilMoisture': '土壤湿度',
  'table.station': '站点',
  'table.type': '异常类型',
  'table.current': '当前值',
  'table.threshold': '阈值',
  'table.time': '时间',
}
