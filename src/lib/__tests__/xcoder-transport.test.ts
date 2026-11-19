import { expect, it, vi } from "vitest";
import { xcoderFetch } from "../xcoder-transport";
it("gives Xcoder enough reasoning budget without changing messages or other models", async () => {
  const fake = vi.fn(async () => new Response('{}'));
  const messages = [{ role: "user", content: "judge" }];
  await xcoderFetch(fake)("https://example.test", { body: JSON.stringify({ model: "Xmodel-LLM-coder1.0", max_tokens: 8000, messages }) });
  expect(JSON.parse((fake.mock.calls[0] as unknown as [unknown, RequestInit])[1].body as string)).toEqual({ model: "Xmodel-LLM-coder1.0", max_tokens: 16000, messages });
  const request = { body: JSON.stringify({ model: "other", max_tokens: 100 }) };
  await xcoderFetch(fake)("https://example.test", request);
  expect((fake.mock.calls[1] as unknown as [unknown, RequestInit])[1]).toBe(request);
});
