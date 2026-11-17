const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const output = {};
const code = ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname, '../lib/form-snapshot.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
new Function('exports', code)(output);
const { formSnapshot } = output;
const fields = [
  { name: 'announcement', type: 'textarea', value: 'An already saved announcement' },
  { name: 'scheduledDate', type: 'date', value: '2026-11-18' },
  { name: 'daysEarly', type: 'number', value: '1' },
  { name: 'destination', type: 'select-one', value: 'discord' },
  { name: 'removePings', type: 'checkbox', value: 'on', checked: false },
  { name: 'requestId', type: 'hidden', value: 'initial-token' },
];
const initial = formSnapshot(fields);
assert.equal(formSnapshot(fields), initial, 'Opening a saved announcement must not count as editing');
for (const field of fields.slice(0, 4)) {
  const original = field.value;
  field.value = `${original}-changed`;
  assert.notEqual(formSnapshot(fields), initial, `Changes to ${field.name} must warn`);
  field.value = original;
  assert.equal(formSnapshot(fields), initial, 'Reverting changes must remove the warning');
}
fields[4].checked = true;
assert.notEqual(formSnapshot(fields), initial, 'Checkbox changes must warn');
fields[4].checked = false;
fields[5].value = 'new-token';
assert.equal(formSnapshot(fields), initial, 'Request tokens must not trigger a warning');
const empty = [{ name: 'announcement', type: 'textarea', value: '' }];
assert.notEqual(formSnapshot(empty), initial, 'Each opening must capture its own starting values');
const blank = formSnapshot(empty);
empty[0].value = 'A new draft';
assert.notEqual(formSnapshot(empty), blank, 'New draft content must warn');
console.log('Form snapshot checks passed: saved content, edits, reversions, dates, delivery, checkboxes, tokens, and new drafts.');
