import { FOLLOWS_KEY } from "./follows";
import { STORAGE_KEY } from "./library";
import { parseLook, type LookId } from "./look";
import { PROGRESS_KEY } from "./progress";
import { WATCHING_KEY } from "./watching";

/** Whether suggestions are turned off. */
export const SUGGESTIONS_KEY = "rideau:suggestions:v1";
export const SEARCHES_KEY = "rideau:searches:v1";
/** Everything a profile has for itself. All of it goes when the profile is deleted. */
export const PERSONAL_KEYS = [STORAGE_KEY, PROGRESS_KEY, WATCHING_KEY, SEARCHES_KEY, FOLLOWS_KEY, SUGGESTIONS_KEY] as const;
export type PersonalKey = (typeof PERSONAL_KEYS)[number];

/** What the account held when this browser last heard from it. */
export const SYNCED_KEY = "rideau:synced:v1";

export const AVATARS = ["curtain", "ticket", "spotlight", "reel", "mask", "popcorn", "clapper", "star"] as const;
export type ReadyAvatar = (typeof AVATARS)[number];
/** A ready-made one, or one that someone put together. */
export type AvatarId = ReadyAvatar | LookId;
export const isReady = (value: unknown): value is ReadyAvatar => AVATARS.includes(value as ReadyAvatar);
export const isAvatar = (value: unknown): value is AvatarId => isReady(value) || parseLook(value) !== null;

export interface Profile {
  id: string;
  name: string;
  avatar: AvatarId;
}

export interface Profiles {
  active: string;
  list: Profile[];
}

export const PROFILES_KEY = "rideau:profiles:v1";
/** As many as there are avatars, which is also what the fan has room for. */
export const PROFILE_LIMIT = AVATARS.length;
export const NAME_LIMIT = 20;
/** The first profile keeps the lists that were already there before profiles existed. */
export const FIRST = "main";
export const NO_PROFILES: Profiles = Object.freeze({ active: FIRST, list: [] }) as unknown as Profiles;

/** Where a list of the profile in use is kept. The first profile has the plain key. */
export const profileKey = (key: string, id: string) => (id === FIRST ? key : `${key}:${id}`);

export const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, NAME_LIMIT).trim();

const isProfile = (value: unknown): value is Profile => {
  const p = value as Profile | null;
  return typeof p === "object" && p !== null && typeof p.id === "string" && /^[a-z0-9-]{1,36}$/.test(p.id) && typeof p.name === "string" && cleanName(p.name) !== "" && isAvatar(p.avatar);
};

export function parseProfiles(raw: string | null): Profiles {
  if (!raw) return NO_PROFILES;
  try {
    const data = JSON.parse(raw) as Partial<Profiles> | null;
    const list = Array.isArray(data?.list) ? data.list.filter(isProfile).filter((p, i, all) => all.findIndex((other) => other.id === p.id) === i).slice(0, PROFILE_LIMIT) : [];
    if (!list.length) return NO_PROFILES;
    return { list, active: list.some((p) => p.id === data?.active) ? data!.active! : list[0].id };
  } catch {
    return NO_PROFILES;
  }
}

/** Adds a profile and switches to it. The first one, or one after "main" was deleted, takes over the plain keys. */
export function addProfile(profiles: Profiles, name: string, avatar: AvatarId, newId: string): Profiles {
  const clean = cleanName(name);
  if (!clean || profiles.list.length >= PROFILE_LIMIT) return profiles;
  const id = profiles.list.some((p) => p.id === FIRST) ? newId : FIRST;
  return { active: id, list: [...profiles.list, { id, name: clean, avatar }] };
}

export const switchProfile = (profiles: Profiles, id: string): Profiles => (profiles.list.some((p) => p.id === id) ? { ...profiles, active: id } : profiles);

export const changeProfileAvatar = (profiles: Profiles, id: string, avatar: AvatarId): Profiles => ({ ...profiles, list: profiles.list.map((p) => (p.id === id ? { ...p, avatar } : p)) });

export function removeProfile(profiles: Profiles, id: string): Profiles {
  const list = profiles.list.filter((p) => p.id !== id);
  if (!list.length) return NO_PROFILES;
  return { list, active: profiles.active === id ? list[0].id : profiles.active };
}
