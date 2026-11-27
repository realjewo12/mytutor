// © MBOGLABS. All rights reserved.
// Run with: npm run check:classes
// Checks public/config/classes.json after you edit it.
import { readFile } from 'node:fs/promises';
import { validateClassesConfig } from '../src/services/classesValidate.js';

const path = new URL('../public/config/classes.json', import.meta.url);

try {
  const config = JSON.parse(await readFile(path, 'utf8'));
  validateClassesConfig(config);
  for (const sub of config.subsystems) {
    console.log(`✔ ${sub.id}: ${sub.classes.length} classes`);
  }
  console.log('classes.json is valid.');
} catch (err) {
  // JSON.parse errors (e.g. a missing comma) also land here.
  console.error('✘ ' + err.message);
  process.exit(1);
}
