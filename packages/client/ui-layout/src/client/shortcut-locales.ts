/** Layout command and floating AI drawer labels. */
export const zh = {
  toggle: '展开／收起左侧栏',
  aiAssistant: 'AI 助手',
  openAiDrawer: '打开 AI 助手抽屉',
  closeAiDrawer: '收起 AI 助手',
}
/** English labels for the same layout commands. */
export const en: Record<keyof typeof zh, string> = {
  toggle: 'Toggle left sidebar',
  aiAssistant: 'AI assistant',
  openAiDrawer: 'Open AI assistant drawer',
  closeAiDrawer: 'Close AI assistant',
}

/** Japanese copy, checked against the English keys. */
export const ja = {
  toggle: '左サイドバーを切り替え',
  aiAssistant: 'AI アシスタント',
  openAiDrawer: 'AI アシスタントを開く',
  closeAiDrawer: 'AI アシスタントを閉じる',
} satisfies Record<keyof typeof en, string>

/** Spanish dictionary, checked against the English keys. */
export const es = {
  toggle: 'Alternar barra lateral izquierda',
  aiAssistant: 'Asistente IA',
  openAiDrawer: 'Abrir asistente IA',
  closeAiDrawer: 'Cerrar asistente IA',
} satisfies Record<keyof typeof en, string>

/** French dictionary, checked against the English keys. */
export const fr = {
  toggle: 'Basculer la barre latérale gauche',
  aiAssistant: 'Assistant IA',
  openAiDrawer: 'Ouvrir l’assistant IA',
  closeAiDrawer: 'Fermer l’assistant IA',
} satisfies Record<keyof typeof en, string>

/** German dictionary, checked against the English keys. */
export const de = {
  toggle: 'Linke Seitenleiste umschalten',
  aiAssistant: 'KI-Assistent',
  openAiDrawer: 'KI-Assistent öffnen',
  closeAiDrawer: 'KI-Assistent schließen',
} satisfies Record<keyof typeof en, string>

/** Russian dictionary, checked against the English keys. */
export const ru = {
  toggle: 'Переключить левую боковую панель',
  aiAssistant: 'ИИ-ассистент',
  openAiDrawer: 'Открыть ИИ-ассистента',
  closeAiDrawer: 'Закрыть ИИ-ассистента',
} satisfies Record<keyof typeof en, string>

/** Portuguese dictionary, checked against the English keys. */
export const pt = {
  toggle: 'Alternar barra lateral esquerda',
  aiAssistant: 'Assistente IA',
  openAiDrawer: 'Abrir assistente IA',
  closeAiDrawer: 'Fechar assistente IA',
} satisfies Record<keyof typeof en, string>
