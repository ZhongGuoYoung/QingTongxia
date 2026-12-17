/** Layout General Settings row copy in all supported client locales. */
export const zh = {
  'rightbarPosition.title': '侧边面板位置',
  'rightbarPosition.description': '选择业务与侧边面板放在右侧、中间，或作为全屏主工作区（AI 对话改为右侧悬浮抽屉）',
  'rightbarPosition.right': '右侧（默认）',
  'rightbarPosition.center': '中间（对话框靠右）',
  'rightbarPosition.main': '业务主屏（AI 悬浮抽屉）',
}

/** Keys owned by the `settings.layout` locale namespace. */
export type LayoutSettingsKey = keyof typeof zh

/** English copy, checked against the Chinese keys. */
export const en: Record<LayoutSettingsKey, string> = {
  'rightbarPosition.title': 'Side panel position',
  'rightbarPosition.description': 'Choose whether the side panel appears on the right or in the center with the conversation on the right',
  'rightbarPosition.right': 'Right (default)',
  'rightbarPosition.center': 'Center (chat on right)',
  'rightbarPosition.main': 'Workspace main (AI drawer)',
}

/** Japanese copy, checked against the English keys. */
export const ja = {
  'rightbarPosition.title': 'サイドパネルの位置',
  'rightbarPosition.description': 'マップやファイルなどのサイドパネルを右側、または中央（チャットを右側）に配置します',
  'rightbarPosition.right': '右側（デフォルト）',
  'rightbarPosition.center': '中央（チャットを右側）',
  'rightbarPosition.main': 'ワークスペース優先（AIドロワー）',
} satisfies Record<LayoutSettingsKey, string>

/** Spanish copy, checked against the English keys. */
export const es = {
  'rightbarPosition.title': 'Posición del panel lateral',
  'rightbarPosition.description': 'Elige si el panel lateral aparece a la derecha o en el centro con la conversación a la derecha',
  'rightbarPosition.right': 'Derecha (predeterminado)',
  'rightbarPosition.center': 'Centro (chat a la derecha)',
  'rightbarPosition.main': 'Panel principal (cajón IA)',
} satisfies Record<LayoutSettingsKey, string>

/** French copy, checked against the English keys. */
export const fr = {
  'rightbarPosition.title': 'Position du panneau latéral',
  'rightbarPosition.description': 'Choisir si le panneau latéral s’affiche à droite ou au centre avec la conversation à droite',
  'rightbarPosition.right': 'Droite (par défaut)',
  'rightbarPosition.center': 'Centre (discussion à droite)',
  'rightbarPosition.main': 'Espace principal (tiroir IA)',
} satisfies Record<LayoutSettingsKey, string>

/** German copy, checked against the English keys. */
export const de = {
  'rightbarPosition.title': 'Position der Seitenleiste',
  'rightbarPosition.description': 'Festlegen, ob das Seitenpanel rechts oder in der Mitte (Chat rechts) angezeigt wird',
  'rightbarPosition.right': 'Rechts (Standard)',
  'rightbarPosition.center': 'Mitte (Chat rechts)',
  'rightbarPosition.main': 'Hauptbereich (KI-Drawer)',
} satisfies Record<LayoutSettingsKey, string>

/** Russian copy, checked against the English keys. */
export const ru = {
  'rightbarPosition.title': 'Положение боковой панели',
  'rightbarPosition.description': 'Выберите расположение боковой панели: справа или по центру (чат справа)',
  'rightbarPosition.right': 'Справа (по умолчанию)',
  'rightbarPosition.center': 'По центру (чат справа)',
  'rightbarPosition.main': 'Основная область (панель ИИ)',
} satisfies Record<LayoutSettingsKey, string>

/** Portuguese copy, checked against the English keys. */
export const pt = {
  'rightbarPosition.title': 'Posição do painel lateral',
  'rightbarPosition.description': 'Escolha se o painel lateral aparece à direita ou no centro com a conversa à direita',
  'rightbarPosition.right': 'Direita (padrão)',
  'rightbarPosition.center': 'Centro (chat à direita)',
  'rightbarPosition.main': 'Área principal (gaveta IA)',
} satisfies Record<LayoutSettingsKey, string>
