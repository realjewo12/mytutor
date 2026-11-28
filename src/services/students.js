// © MBOGLABS. All rights reserved.
// Students of an account, saved ON THIS PHONE first (works offline).
//
// Saved list per account, key "students:<accountId>":
//   { id, name, classId, lang, createdAt, updatedAt, dirty, deleted }
//   - id:      created here (UUID), so a student added offline keeps the same id on the server
//   - classId: an id from classes.json, or null until a class is chosen
//   - lang:    'en' | 'fr' — the language used when this student is selected
//   - dirty:   true = changed on this phone, not yet sent to Supabase (see sync.js)
//   - deleted: true = removed here, waiting to be removed on the server
//
// "Current student" per account, key "currentStudentId:<accountId>".

import * as storage from './storage.js';
import { uuid } from './uuid.js';

export const NAME_MAX = 40;

const listKey = (accountId) => `students:${accountId}`;
const currentKey = (accountId) => `currentStudentId:${accountId}`;

const changeListeners = [];
/** fn() is called after every local change (main.js uses it to start a sync). */
export function onStudentsChanged(fn) {
  changeListeners.push(fn);
}
function changed() {
  changeListeners.forEach((fn) => fn());
}

// ----- raw access (also used by sync.js) -----
export async function readAllRaw(accountId) {
  const list = await storage.get(listKey(accountId), []);
  return Array.isArray(list) ? list : [];
}

export async function writeAllRaw(accountId, list) {
  return storage.set(listKey(accountId), list);
}

// ----- for the screens -----
/** Students to show (not deleted), oldest first. */
export async function listStudents(accountId) {
  return (await readAllRaw(accountId))
    .filter((s) => !s.deleted)
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
}

export async function getStudent(accountId, id) {
  return (await listStudents(accountId)).find((s) => s.id === id) ?? null;
}

/** Number of changes not yet sent to the server. */
export async function pendingCount(accountId) {
  return (await readAllRaw(accountId)).filter((s) => s.dirty).length;
}

/** Trim and squeeze spaces: "  Ama   Ngo " -> "Ama Ngo". Returns null if invalid. */
export function cleanName(input) {
  const name = String(input ?? '').replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= NAME_MAX ? name : null;
}

export async function addStudent(accountId, rawName) {
  const name = cleanName(rawName);
  if (!name) return { ok: false, code: 'studentNameInvalid' };
  const now = new Date().toISOString();
  const student = {
    id: uuid(), name, classId: null, lang: null,
    createdAt: now, updatedAt: now, dirty: true, deleted: false,
  };
  const list = await readAllRaw(accountId);
  list.push(student);
  await writeAllRaw(accountId, list);
  await setCurrentStudent(accountId, student.id);
  changed();
  return { ok: true, student };
}

/** Change some fields, e.g. updateStudent(acc, id, { classId: 'cp', lang: 'fr' }). */
export async function updateStudent(accountId, id, changes) {
  const list = await readAllRaw(accountId);
  const index = list.findIndex((s) => s.id === id);
  if (index < 0) return false;
  const before = list[index];
  const isDifferent = Object.entries(changes).some(([key, value]) => before[key] !== value);
  if (!isDifferent) return true; // nothing to save, nothing to sync
  list[index] = { ...before, ...changes, updatedAt: new Date().toISOString(), dirty: true };
  await writeAllRaw(accountId, list);
  changed();
  return true;
}

/** Remove a student (kept as "deleted" until the server confirms). */
export async function removeStudent(accountId, id) {
  await updateStudent(accountId, id, { deleted: true });
  if ((await storage.get(currentKey(accountId))) === id) await storage.remove(currentKey(accountId));
}

// ----- current student -----
export async function getCurrentStudent(accountId) {
  const id = await storage.get(currentKey(accountId));
  return id ? getStudent(accountId, id) : null;
}

export async function setCurrentStudent(accountId, id) {
  await storage.set(currentKey(accountId), id);
}

export async function clearCurrentStudent(accountId) {
  await storage.remove(currentKey(accountId));
}

/** Forget all students of an account on this phone (when the account is removed). */
export async function clearLocalData(accountId) {
  await storage.remove(listKey(accountId));
  await storage.remove(currentKey(accountId));
}
