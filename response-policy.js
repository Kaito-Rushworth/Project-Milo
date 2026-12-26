const complexTask = /\b(debug|diagnos\w*|proof|prove|derive|derivation|optimi[sz]\w*|trade[- ]?offs?|architecture|algorithm|analy[sz]\w*|step[- ]by[- ]step|reason\w*|compare|implement|refactor|calculate|equation)\b/i
const currentInformation = /\b(latest|current(?:ly)?|today|news|weather|stock price|look (?:it |this |that )?up|search the web|find sources)\b/i

export function selectMode(requested, input) {
  if (requested !== 'auto') return requested
  const latest = input.at(-1).content
  const prompt = latest[0].text
  if (currentInformation.test(prompt)) return 'research'
  if (latest.length > 1 || prompt.length > 1200 || /```/.test(prompt) || complexTask.test(prompt)) return 'deep'
  // Short follow-ups often rely on the task in the preceding user turn.
  if (prompt.length < 160 && /\b(it|that|this|those|them|more|why|continue)\b/i.test(prompt)) {
    const previous = input.at(-3)?.content
    if (Array.isArray(previous) && (previous.length > 1 || complexTask.test(previous[0].text))) return 'deep'
  }
  return 'chat'
}

export function responsePolicy(mode, input, fastModel, deepModel) {
  const selectedMode = selectMode(mode, input)
  const model = selectedMode === 'chat' ? fastModel : deepModel
  // Only use 'none' for the model family whose support has been verified.
  const effort = selectedMode === 'deep' ? 'high' : selectedMode === 'research' ? 'medium'
    : /^gpt-5\.6(?:-|$)/.test(model) ? 'none' : 'low'
  return { mode: selectedMode, model, effort }
}
