"use client";

import { ACCOUNT_KEY, type Account, type AccountErrorCode } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { addProfile, changeProfileAvatar, parseProfiles, PERSONAL_KEYS, profileKey, PROFILES_KEY, removeProfile, switchProfile, SYNCED_KEY, type AvatarId, type PersonalKey, type Profile, type Profiles } from "@/shared/lib/profiles";
import { accountStore } from "./use-account";
import { createStoredValue, useStoredValue, type StoredValue } from "./use-stored-value";

/** An account has its own list of profiles here, so the profiles of the browser stay as they were. */
const listKey = (account = accountStore.get()) => (account ? `${PROFILES_KEY}@${account.id}` : PROFILES_KEY);
const store = createStoredValue<Profiles>(listKey, parseProfiles, accountStore.subscribe);

export const profilesNow = () => store.get();
export const activeProfile = () => store.get().active;

/** Like createStoredValue, but every profile has its own. */
export function createPersonalValue<T>(key: PersonalKey, parse: (raw: string | null) => T): StoredValue<T> {
  return createStoredValue(() => profileKey(key, activeProfile()), parse, store.subscribe);
}

export const useProfiles = () => useStoredValue(store, (profiles) => profiles);
export const useActiveProfile = () => useStoredValue(store, ({ active, list }) => list.find((p) => p.id === active) ?? null);

type Failure = AccountErrorCode | "storage";

/** Makes a profile, in the account when there is one, and switches to it. Gives what went wrong, or null. */
export async function createProfile(name: string, avatar: AvatarId): Promise<Failure | null> {
  if (!accountStore.get()) return store.set((profiles) => addProfile(profiles, name, avatar, Date.now().toString(36))) ? null : "storage";
  const made = await accountRequest<Profile>("/profiles", { body: { name, avatar } });
  if (!made.ok) return made.error;
  return store.set(({ list }) => ({ active: made.data.id, list: [...list.filter((p) => p.id !== made.data.id), made.data] })) ? null : "storage";
}

/** Gives a profile another avatar. Gives what went wrong, or null. */
export async function changeAvatar(id: string, avatar: AvatarId): Promise<Failure | null> {
  if (accountStore.get()) {
    const changed = await accountRequest<Profile>(`/profiles/${id}`, { method: "PATCH", body: { avatar } });
    if (!changed.ok) return changed.error;
  }
  return store.set((profiles) => changeProfileAvatar(profiles, id, avatar)) ? null : "storage";
}

export const chooseProfile = (id: string) => store.set((profiles) => switchProfile(profiles, id));

function forget(id: string) {
  for (const key of [...PERSONAL_KEYS, SYNCED_KEY]) localStorage.removeItem(profileKey(key, id));
}

/** Deletes a profile with its lists. */
export async function deleteProfile(id: string): Promise<Failure | null> {
  if (accountStore.get()) {
    const gone = await accountRequest(`/profiles/${id}`, { method: "DELETE" });
    // Another browser may have deleted it already.
    if (!gone.ok && gone.error !== "missing") return gone.error;
  }
  if (!store.set((profiles) => removeProfile(profiles, id))) return "storage";
  forget(id);
  // The lists may belong to the plain keys, which are in use when no profile is left.
  store.notify();
  return null;
}

/** Takes over what the server says about the account. The profile in use stays in use. */
export function enterAccount({ id, email, profiles }: Account): boolean {
  try {
    const key = listKey({ id, email });
    const before = parseProfiles(localStorage.getItem(key));
    for (const old of before.list) if (!profiles.some((p) => p.id === old.id)) forget(old.id);
    // Written before the account is, so that nothing is drawn or saved for an account without profiles.
    localStorage.setItem(key, JSON.stringify({ list: profiles, active: profiles.some((p) => p.id === before.active) ? before.active : profiles[0].id }));
  } catch {
    return false;
  }
  const known = accountStore.get();
  if ((known?.id !== id || known.email !== email) && !accountStore.set(() => ({ id, email }))) return false;
  store.notify();
  return true;
}

/** Back to the profiles of this browser. With `clean`, nothing of the account stays here. */
export function leaveAccount(clean: boolean) {
  const account = accountStore.get();
  if (!account) return;
  const { list } = store.get();
  localStorage.removeItem(ACCOUNT_KEY);
  accountStore.notify();
  if (!clean) return;
  for (const { id } of list) forget(id);
  localStorage.removeItem(listKey(account));
}
