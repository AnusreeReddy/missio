// The model only phrases a mission title and per-step instructions for
// content items already selected by the deterministic mission generator.
// It must never create or substitute problems, exercises, or other activities.
//
// If ANTHROPIC_API_KEY is unavailable or the response is invalid, callers use
// deterministic domain adapters instead.

const MODEL = 'claude-sonnet-4-6';

export async function packageMissionWithAI({ domain, topic, difficulty, items }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const systemPrompt = `You package an existing ${domain} mission into a concise, motivating title and per-step instructions.
Respond with STRICT JSON only, matching exactly this shape, no prose, no markdown fences:
{"title": string, "steps": [{"itemIndex": number, "instruction": string}]}
Rules:
- "itemIndex" must reference the provided items array by position (0-based).
- Every provided item must appear exactly once; do not omit, duplicate, reorder by inventing, or add items.
- Do not invent activities, tasks, problems, exercises, facts, URLs, or completion requirements.
- Preserve the meaning and safety-relevant details of each supplied item.
- Keep each instruction under 25 words, plain and encouraging, in the second person.`;

  const userPrompt = `Domain: ${domain}\nTopic: ${topic}\nDifficulty: ${difficulty}\nItems: ${JSON.stringify(
    items.map((item, idx) => ({
      idx,
      label: item.payload?.title || item.payload?.name || item.payload?.label,
      meta: item.payload,
    }))
  )}`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 800,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const responseText = (data.content || []).find((content) => content.type === 'text')?.text;
    if (!responseText) return null;
    const parsed = JSON.parse(responseText.trim());
    if (!validatePackaging(parsed, items.length)) return null;
    return parsed;
  } catch (err) {
    console.warn('[ai/client] packaging call failed, falling back:', err.message);
    return null;
  }
}

function validatePackaging(parsed, itemCount) {
  if (!parsed || typeof parsed.title !== 'string' || !Array.isArray(parsed.steps)) return false;
  if (parsed.steps.length !== itemCount) return false;

  const seen = new Set();
  for (const step of parsed.steps) {
    if (!Number.isInteger(step.itemIndex) || typeof step.instruction !== 'string') return false;
    if (step.itemIndex < 0 || step.itemIndex >= itemCount || seen.has(step.itemIndex)) return false;
    seen.add(step.itemIndex);
  }
  return seen.size === itemCount;
}
