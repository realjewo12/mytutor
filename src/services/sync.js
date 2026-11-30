// © MBOGLABS. All rights reserved.
// Sends students changed on this phone to Supabase, then downloads the
// account's students (e.g. added on another phone).
//
// Rules (simple on purpose):
//   1. PUSH: every "dirty" student is sent (upsert), every "deleted" one removed.
//   2. PULL: the server list becomes the phone list, EXCEPT students changed on
//      this phone that are still waiting to be sent: the phone's version wins.
// Runs only when: online + an online session exists for the current account.
// Never blocks the app: if anything fails, the changes simply wait for next time.

import { supabase, isConfigured } from './supabase.js';
import { getCurrentAccount, hasOnlineSession } from './auth.js';
import * as students from './students.js';
import { isOnline } from './network.js';

let running = null;
let timer = null;

/** Sync now (if a sync is already running, wait for that one). */
export function syncNow() {
  if (!running) running = doSync().finally(() => { running = null; });
  return running;
}

/** Sync shortly after a change (groups quick successive changes into one sync). */
export function syncSoon(delayMs = 800) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, delayMs);
}

/** Sync, but never wait longer than maxMs (used right after login). */
export function syncWithTimeout(maxMs = 4000) {
  return Promise.race([syncNow(), new Promise((resolve) => setTimeout(() => resolve('timeout'), maxMs))]);
}

async function doSync() {
  const account = await getCurrentAccount();
  if (!account || !isConfigured || !isOnline()) return 'skipped';
  if (!(await hasOnlineSession())) return 'skipped'; // e.g. offline login, not reconnected yet

  try {
    // ---- 1. PUSH ----
    const snapshot = await students.readAllRaw(account.id);
    const sent = new Map(); // id -> updatedAt at the moment we sent it
    for (const s of snapshot.filter((x) => x.dirty)) {
      const { error } = s.deleted
        ? await supabase.from('students').delete().eq('id', s.id)
        : await supabase.from('students').upsert({
            id: s.id,
            account_id: account.id,
            name: s.name,
            class_id: s.classId,
            lang: s.lang,
          });
      if (error) throw error;
      sent.set(s.id, s.updatedAt);
    }

    // ---- 2. PULL ----
    const { data: rows, error } = await supabase
      .from('students')
      .select('id, name, class_id, lang, created_at, updated_at')
      .order('created_at');
    if (error) throw error;

    // Re-read: the user may have changed something while we were sending.
    const localNow = (await students.readAllRaw(account.id)).map((s) =>
      sent.get(s.id) === s.updatedAt ? { ...s, dirty: false } : s, // sent and unchanged since -> clean
    );
    await students.writeAllRaw(account.id, merge(localNow, rows));
    return 'synced';
  } catch (err) {
    console.warn('[sync] will retry later:', err?.message ?? err);
    return 'error';
  }
}

/** Combine the phone list and the server rows (see the rules at the top). */
export function merge(localList, serverRows) {
  const local = new Map(localList.map((s) => [s.id, s]));
  const result = [];

  for (const row of serverRows) {
    const mine = local.get(row.id);
    if (mine?.dirty) {
      result.push(mine); // changed here, not sent yet: keep the phone's version
    } else {
      result.push({
        id: row.id, name: row.name, classId: row.class_id, lang: row.lang,
        createdAt: row.created_at, updatedAt: row.updated_at, dirty: false, deleted: false,
      });
    }
    local.delete(row.id);
  }
  // Left: students not on the server. Keep only those still waiting to be sent
  // (new ones, or deletions not confirmed). Clean ones were deleted elsewhere.
  for (const mine of local.values()) {
    if (mine.dirty) result.push(mine);
  }
  // A sent deletion that is no longer on the server is finished: drop it.
  return result.filter((s) => !(s.deleted && !s.dirty));
}
