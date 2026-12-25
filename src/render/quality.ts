// The graphics presets, from the richest. Ultra is for a computer with a graphics card of its own, and is never chosen
// for the player: everything High has, thicker, sharper and further off. High: a computer. Low: tablets and phones.
// Minimal: weak tablet GPUs (an Adreno 510): no shadow maps, no grass, no anti-aliasing pass, a pixel per CSS pixel.

export const QUALITIES = ['ultra', 'high', 'low', 'minimal'] as const;
export type Quality = (typeof QUALITIES)[number];

/** The full picture: the scans' normals, temporal anti-aliasing, occlusion, every bush and tree. */
export function isFull(quality: Quality): boolean {
  return quality === 'ultra' || quality === 'high';
}

/** A preset by its name, or null. */
export function qualityOf(name: unknown): Quality | null {
  return QUALITIES.find((q) => q === name) ?? null;
}
