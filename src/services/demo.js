// © MBOGLABS. All rights reserved.
// PUBLIC DEMO (built with VITE_DEMO=true, see .github/workflows/demo.yml).
//
// The demo has no sign-up, no login and no server: one click opens a sample
// account with two invented students. Everything stays in the visitor's browser,
// so no personal data about a child or a parent is ever collected.

import * as accounts from './accounts.js';
import { writeAllRaw, clearLocalData } from './students.js';

export const isDemo = import.meta.env.VITE_DEMO === 'true';

const DEMO_ACCOUNT_ID = 'demo';

const sample = (id, name, classId, lang, createdAt) => ({
  id, name, classId, lang, createdAt, updatedAt: createdAt, dirty: false, deleted: false,
});

/** Open the sample account, always starting from the same two students. */
export async function startDemo() {
  await clearLocalData(DEMO_ACCOUNT_ID);
  await writeAllRaw(DEMO_ACCOUNT_ID, [
    sample('demo-1', 'Ama', 'class-1', 'en', '2026-01-01T00:00:00.000Z'),
    sample('demo-2', 'Paul', 'class-4', 'fr', '2026-01-02T00:00:00.000Z'),
  ]);
  await accounts.saveAccount({ id: DEMO_ACCOUNT_ID, email: 'demo', phone: null, verifier: null });
  await accounts.setCurrentAccount(DEMO_ACCOUNT_ID);
}
