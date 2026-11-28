// © MBOGLABS. All rights reserved.
// Decides which screen a logged-in person should see first:
//   no student chosen yet          -> "Who is learning?"
//   student without a valid class  -> choose the class
//   student with a valid class     -> that class's home  (works in airplane mode)

import { getCurrentAccount } from './auth.js';
import { getCurrentStudent } from './students.js';
import { loadClasses, findClass } from './classes.js';

export async function landingScreen() {
  const account = await getCurrentAccount();
  if (!account) return 'welcome';
  const student = await getCurrentStudent(account.id);
  if (!student) return 'students';
  return (await hasValidClass(student)) ? 'class-home' : 'choose-class';
}

/** True if the student's class still exists in classes.json. */
export async function hasValidClass(student) {
  if (!student?.classId) return false;
  try {
    return Boolean(findClass(await loadClasses(), student.classId));
  } catch {
    return false; // classes.json broken: the choose-class screen shows the error
  }
}
