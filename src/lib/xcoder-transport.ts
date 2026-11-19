/** Xcoder's reasoning shares the completion budget. Small judge/vision budgets
 * can finish before any visible JSON is produced. Scope the larger budget to
 * the verified model, leaving every other model's request unchanged. */
export function xcoderFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return async (url, init) => {
    if (typeof init?.body !== "string") return baseFetch(url, init);
    let body: Record<string, unknown>;
    try { body = JSON.parse(init.body); } catch { return baseFetch(url, init); }
    if (body.model !== "Xmodel-LLM-coder1.0" || typeof body.max_tokens !== "number" || body.max_tokens >= 16000) {
      return baseFetch(url, init);
    }
    return baseFetch(url, { ...init, body: JSON.stringify({ ...body, max_tokens: 16000 }) });
  };
}
