"use client";

import type { Account, AccountErrorCode } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { FOLLOWS_KEY, parseFollows } from "@/shared/lib/follows";
import { parseLibrary, STORAGE_KEY } from "@/shared/lib/library";
import { FIRST, parseProfiles, profileKey, PROFILES_KEY, SYNCED_KEY } from "@/shared/lib/profiles";
import { parseProgress, PROGRESS_KEY } from "@/shared/lib/progress";
import { applyChanges, diffEntries, fromEntries, isEmpty, parseEntries, planImport, toEntries, type Changes, type Entry, type ImportSource } from "@/shared/lib/sync";
import { parseWatching, WATCHING_KEY } from "@/shared/lib/watching";
import { accountStore } from "./use-account";
import { followsStore } from "./use-follows";
import { libraryStore } from "./use-library";
import { activeProfile, chooseProfile, createProfile, enterAccount, leaveAccount, profilesNow } from "./use-profiles";
import { progressStore } from "./use-progress";
import { watchingStore } from "./use-watching";

/*
 * Lists are always read from and written to this browser first, so the site stays quick and works offline. What the
 * server last said is kept beside them; the difference between the two is what still has to be sent.
 */

const LISTS = [STORAGE_KEY, PROGRESS_KEY, WATCHING_KEY, FOLLOWS_KEY] as const;
const stores = [libraryStore, progressStore, watchingStore, followsStore];
const SEND_AFTER = 2000;
const RETRY_AFTER = 60_000;
/** The most a browser sends for a page that is closing. */
const KEEPALIVE_BYTES = 60_000;

const at = (key: string, profile: string) => localStorage.getItem(profileKey(key, profile));
const listsOf = (profile: string): Entry[] =>
  toEntries({ library: parseLibrary(at(STORAGE_KEY, profile)), trailers: parseProgress(at(PROGRESS_KEY, profile)), watching: parseWatching(at(WATCHING_KEY, profile)), follows: parseFollows(at(FOLLOWS_KEY, profile)) });

function syncedOf(profile: string): Entry[] {
  // Lists that are gone altogether were cleared by the browser. That must not empty the account.
  if (LISTS.every((key) => at(key, profile) === null)) return [];
  try {
    return parseEntries(JSON.parse(at(SYNCED_KEY, profile) ?? "[]"));
  } catch {
    return [];
  }
}

/** Takes over the server's answer, with what changed here while it was on its way. */
function receive(profile: string, sent: Entry[], server: Entry[]) {
  const { library, trailers, watching, follows } = fromEntries(applyChanges(server, diffEntries(sent, listsOf(profile))));
  const write = (key: string, value: unknown) => localStorage.setItem(profileKey(key, profile), JSON.stringify(value));
  write(STORAGE_KEY, library);
  write(PROGRESS_KEY, trailers);
  write(WATCHING_KEY, watching);
  write(FOLLOWS_KEY, follows);
  // Last, because a full browser stops here: better to send something twice than to take it for deleted.
  write(SYNCED_KEY, server);
  if (activeProfile() === profile) stores.forEach((store) => store.notify());
}

/** True while someone logs out or deletes the account, when a save under way must not write or decide anything. */
let leaving = false;

/** Sends what changed and takes over what others changed. Gives what went wrong, or null. */
async function syncNow({ evenIfSame = false } = {}): Promise<AccountErrorCode | null> {
  const account = accountStore.get();
  const profile = activeProfile();
  if (!account || leaving || profile === FIRST) return null;
  const sent = listsOf(profile);
  const changes = diffEntries(syncedOf(profile), sent);
  if (!evenIfSame && isEmpty(changes)) return null;
  const answer = await accountRequest<{ entries: unknown }>(`/profiles/${profile}/sync`, { body: changes });
  // Logged out in the meantime: nothing of the account may be written any more.
  if (leaving || accountStore.get()?.id !== account.id) return null;
  if (!answer.ok) return answer.error;
  try {
    receive(profile, sent, parseEntries(answer.data.entries));
  } catch {}
  return null;
}

/** Asks who is logged in and brings the lists up to date. */
async function refresh(): Promise<AccountErrorCode | null> {
  if (leaving) return null;
  const answer = await accountRequest<Account>("", { method: "GET" });
  if (leaving) return null;
  if (!answer.ok) return answer.error;
  enterAccount(answer.data);
  return syncNow({ evenIfSame: true });
}

/** Keeps the lists and the account alike for as long as the page is open. */
export function startSync({ signedIn, onSignedOut }: { signedIn: boolean; onSignedOut: () => void }): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  /** Something was asked for while busy. */
  let again = false;

  const plan = (delay: number, evenIfSame = false) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      void run(() => syncNow({ evenIfSame }));
    }, delay);
  };
  const run = async (task: () => Promise<AccountErrorCode | null>) => {
    if (busy) return void (again = true);
    busy = true;
    const error = await task();
    busy = false;
    if (error === "signed-out" && accountStore.get()) {
      // The lists stay in this browser. What was not sent goes along at the next login.
      leaveAccount(false);
      onSignedOut();
    } else if (error === "missing") {
      void run(refresh);
    } else if (error) plan(RETRY_AFTER);
    else if (again) plan(0, true);
    again = false;
  };

  let profile = activeProfile();
  const changed = () => {
    if (!accountStore.get()) return;
    if (activeProfile() !== profile) {
      profile = activeProfile();
      return void run(() => syncNow({ evenIfSame: true }));
    }
    // Not put off again by each change, or a film being watched would never be saved.
    if (timer === undefined) plan(SEND_AFTER);
  };
  const back = () => { if (document.visibilityState === "visible" && accountStore.get()) void run(refresh); };
  const leave = () => {
    const id = activeProfile();
    if (!accountStore.get() || id === FIRST) return;
    const changes = diffEntries(syncedOf(id), listsOf(id));
    if (!isEmpty(changes) && JSON.stringify(changes).length < KEEPALIVE_BYTES) void accountRequest(`/profiles/${id}/sync`, { body: changes, keepalive: true });
  };

  const stops = stores.map((store) => store.subscribe(changed));
  document.addEventListener("visibilitychange", back);
  window.addEventListener("online", back);
  window.addEventListener("pagehide", leave);
  if (signedIn || accountStore.get()) void run(refresh);
  return () => {
    clearTimeout(timer);
    stops.forEach((stop) => stop());
    document.removeEventListener("visibilitychange", back);
    window.removeEventListener("online", back);
    window.removeEventListener("pagehide", leave);
  };
}

/** Called with the server's answer to a login or a new account. */
export async function begin(account: Account): Promise<boolean> {
  if (!enterAccount(account)) return false;
  await syncNow({ evenIfSame: true });
  return true;
}

/** Saves what is left, ends the session, and takes the account's lists out of this browser. */
export async function logOut(): Promise<AccountErrorCode | null> {
  const unsaved = await syncNow();
  if (unsaved === "off") return unsaved;
  return leaveWith("/logout");
}

/** Asks for the password, or for the email address where there is no password. */
export const removeAccount = (proof: { password: string } | { email: string }) => leaveWith("/delete", proof);

async function leaveWith(path: string, body = {}): Promise<AccountErrorCode | null> {
  leaving = true;
  const answer = await accountRequest(path, { body });
  if (answer.ok) leaveAccount(true);
  leaving = false;
  return answer.ok ? null : answer.error;
}

/* ---------- What this browser kept before there was an account ---------- */

const ASKED_KEY = "rideau:import:v1";

/** The profiles of this browser. Lists that were kept without a profile have no name. */
function browserProfiles(): ImportSource[] {
  try {
    const { list } = parseProfiles(localStorage.getItem(PROFILES_KEY));
    if (list.length) return list.map(({ id, name, avatar }) => ({ name, avatar, entries: listsOf(id) }));
    const entries = listsOf(FIRST);
    return entries.length ? [{ name: null, avatar: null, entries }] : [];
  } catch {
    return [];
  }
}

export const importNow = () => planImport(browserProfiles(), profilesNow());

export function wasAsked(): boolean {
  const account = accountStore.get();
  return !account || localStorage.getItem(`${ASKED_KEY}@${account.id}`) !== null;
}
export function setAsked() {
  const account = accountStore.get();
  try {
    if (account) localStorage.setItem(`${ASKED_KEY}@${account.id}`, "1");
  } catch {}
}

/** Adds the lists to the account. Titles that are there already stay as they are, and this browser keeps its own. */
export async function importLists(): Promise<AccountErrorCode | null> {
  const before = profilesNow().active;
  const { bring } = importNow();
  let failed: AccountErrorCode | null = null;
  for (const { source, target } of bring) {
    let id = target?.id;
    if (!id) {
      const error = await createProfile(source.name!, source.avatar!);
      if (error) {
        failed = error === "storage" ? "off" : error;
        break;
      }
      id = activeProfile();
    }
    if (!source.entries.length) continue;
    const changes: Changes & { keep: true } = { put: source.entries, drop: [], keep: true };
    const answer = await accountRequest(`/profiles/${id}/sync`, { body: changes });
    if (!answer.ok) {
      failed = answer.error;
      break;
    }
  }
  // Making a profile switches to it. The person did not ask for that here.
  chooseProfile(before);
  await syncNow({ evenIfSame: true });
  if (!failed) setAsked();
  return failed;
}
