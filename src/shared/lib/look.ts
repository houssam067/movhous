/** An avatar that someone put together. Each part is the number of a choice; the drawings are in the interface. */
export const LOOK_PARTS = { skin: 6, eyes: 6, mouth: 6, beard: 4, hair: 9, hairColor: 7, extra: 7, shirt: 6, ground: 8 } as const;
export type LookPart = keyof typeof LOOK_PARTS;
export type Look = Record<LookPart, number>;
/** Short enough for the column that already holds the names of the ready-made avatars. */
export type LookId = `me${string}`;

const parts = Object.keys(LOOK_PARTS) as LookPart[];

export const DEFAULT_LOOK: Look = { skin: 2, eyes: 0, mouth: 0, beard: 0, hair: 1, hairColor: 0, extra: 6, shirt: 3, ground: 0 };

/** "me" and one digit for each part, in the order above. */
export const lookId = (look: Look): LookId => `me${parts.map((part) => look[part]).join("")}`;

export function parseLook(id: unknown): Look | null {
  if (typeof id !== "string" || id.length !== parts.length + 2 || !/^me\d+$/.test(id)) return null;
  const look = Object.fromEntries(parts.map((part, i) => [part, Number(id[i + 2])])) as Look;
  return parts.every((part) => look[part] < LOOK_PARTS[part]) ? look : null;
}
