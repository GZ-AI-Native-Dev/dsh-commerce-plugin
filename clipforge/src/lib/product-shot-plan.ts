import type { Shot } from "@/lib/db/schema";

/** Normalize AI commerce shots for image-to-video generation and local cross-fades. */
export function commerceVideoShots(shots: Shot[]): Shot[] {
  const motions = ["zoom_in_slow", "pan_right", "ken_burns", "pan_left"] as const;
  return shots.map((shot, index) => ({
    ...shot,
    visualSource: "ai_generate",
    motion: motions[index % motions.length],
    transition: "ffmpeg_fade",
  }));
}
