// The models offered in ⚙ and what one entry costs on each. Prices checked 2026-12-24 at
// https://platform.claude.com/docs/en/about-claude/pricing ($/MTok: input, output).
// Older models stay in the table: a saved choice keeps working and keeps its own estimate until the owner changes it.
export const DEFAULT_MODEL = 'claude-opus-5-6';
export const MODELS = {
  'claude-opus-5-6': { price: [4, 20] },
  'claude-sonnet-5-6': { price: [2, 10] },
  'claude-haiku-5-5': { price: [0.1, 0.5], longPrice: [0.5, 2.5] }, // longPrice: prompts over 100,000 tokens
  'claude-opus-5-5': { price: [4, 20], newer: 'claude-opus-5-6' },
  'claude-sonnet-5-5': { price: [2, 10], newer: 'claude-sonnet-5-6' },
  'claude-haiku-4-5': { price: [1, 5], newer: 'claude-haiku-5-5', maxImg: 1568 },
};
// Images cost one token per 28×28 px patch, capped per model (vision docs: 4,784; standard tier 1,568).
export const imageTokens = (model, w, h) => Math.min(Math.ceil(w / 28) * Math.ceil(h / 28), MODELS[model]?.maxImg || 4784);
// Dollars for one request.
export function usd(model, tin, tout) {
  const m = MODELS[model] || MODELS[DEFAULT_MODEL];
  const [i, o] = tin > 100000 && m.longPrice ? m.longPrice : m.price;
  return (tin * i + tout * o) / 1e6;
}
// The reply's JSON, or an error whose message is an i18n key when the reply is not a finished entry.
export function readReply(m) {
  const stop = { refusal: 'refusal', max_tokens: 'cutOff', schema_enforcement_failed: 'badShape' }[m.stop_reason];
  if (stop) throw Object.assign(new Error(stop), { key: stop });
  const text = (m.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  for (const s of [text, text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)]) { try { return JSON.parse(s); } catch {} }
  throw Object.assign(new Error('badShape'), { key: 'badShape' });
}
