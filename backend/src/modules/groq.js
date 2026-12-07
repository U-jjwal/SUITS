// Keep diagnostics free of API keys, prompts and provider response bodies.
async function callGroqJson(messages, maxTokens = 700) {
  const keys = [...new Set([process.env.GROQ_API_KEY, process.env.GROQ_FALLBACK_API_KEY]
    .map(key => key?.trim()).filter(Boolean))];
  let apiKey = keys[0];
  const warn = (reason) => console.warn(`SUITS AI unavailable: ${reason}`);
  if (!apiKey) { warn('missing_api_key'); return null; }
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  const reasoning = /^openai\/gpt-oss-/.test(model);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model, temperature: 0.2,
          max_completion_tokens: reasoning ? Math.max(2048, maxTokens * 3) * (attempt + 1) : maxTokens * (attempt + 1),
          ...(reasoning ? { reasoning_effort: 'low' } : {}),
          response_format: { type: 'json_object' }, messages,
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) {
        warn(`http_${res.status}`);
        // At most two requests total; switch credentials for authentication,
        // quota or transient provider failures. Never retry malformed requests.
        if (attempt === 0) {
          if ([401, 403, 429].includes(res.status) && keys[1]) {
            apiKey = keys[1];
            continue;
          }
          if (res.status >= 500) {
            apiKey = keys[1] || apiKey;
            continue;
          }
        }
        return null;
      }
      const data = await res.json();
      const choice = data?.choices?.[0];
      if (choice?.finish_reason === 'length') {
        warn('output_truncated');
        if (attempt === 0) continue;
        return null;
      }
      const raw = choice?.message?.content;
      if (!raw) { warn('empty_response'); return null; }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          warn('invalid_json_object'); return null;
        }
        return parsed;
      } catch {
        warn('invalid_json');
        if (attempt === 0) continue;
        return null;
      }
    } catch (error) {
      warn(error.name === 'TimeoutError' ? 'timeout' : 'network_or_response_error');
      if (attempt === 1) return null;
      apiKey = keys[1] || apiKey;
    }
  }
  return null;
}
module.exports = { callGroqJson };
