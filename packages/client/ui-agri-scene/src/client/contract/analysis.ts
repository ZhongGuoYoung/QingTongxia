/**
 * Shared vocabulary for the "analyze in chat" gesture: the one prompt string the
 * Scene panel hands to the session when the user asks for a deeper reading of
 * the station they clicked. Pure — the panel owns the button, the tool layer
 * owns what the model then does with the text.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/contract/analysis
 */

/** Matches one `{name}` slot in a locale-owned template. */
const SLOT_PATTERN = /\{(\w+)\}/gu

/**
 * Fill the `{name}` slots of a locale-owned template.
 *
 * The template keeps the placeholders — and therefore all the copy — in the
 * locale dictionary; this only substitutes values into it. A slot with no
 * matching entry stays as written, so a template and its values may drift
 * without the sentence losing words.
 *
 * @param template - localized sentence carrying `{name}` slots.
 * @param values - substitution table keyed by slot name.
 * @returns the filled sentence.
 */
export function analysisPrompt(
  template: string,
  values: Readonly<Record<string, string>>,
): string {
  return template.replace(SLOT_PATTERN, (slot, name: string) => values[name] ?? slot)
}
