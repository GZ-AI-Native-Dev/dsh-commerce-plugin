import { describe, expect, it } from "vitest";
import { commerceVideoShots } from "../product-shot-plan";
import type { Shot } from "../db/schema";
describe("AI commerce", () => {
  it("preserves copy and timing while normalizing clip transitions", () => {
    const input = [{ shotId: 1, voiceover: "真实商品", duration: 4, visualSource: "ai_generate" }] as Shot[];
    const [shot] = commerceVideoShots(input);
    expect(shot).toMatchObject({ voiceover: "真实商品", duration: 4, visualSource: "ai_generate", transition: "ffmpeg_fade", motion: "zoom_in_slow" });
    expect(input[0].visualSource).toBe("ai_generate");
  });
});
