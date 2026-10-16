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
  'panel.guideDescription': 'Open the 3D scene panel and drive Cesium through scene_control / weather_query tool calls.',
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
  'panel.guideDescription': '打开三维场景面板，通过 scene_control / weather_query 工具调用驱动 Cesium 与图表。',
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
