const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');

function load(file, dependencies) {
  const output = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'exports', code)(name => {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  }, output);
  return output;
}

async function serverChecks() {
  const logs = [];
  let validDate = true, deliveryError = false, recent = 0;
  const sql = async parts => {
    if (parts.join('').includes('count(*)')) return [{ count: recent }];
    throw new Error('Validation should prevent a database write');
  };
  const dependencies = {};
  // Load only explicit imports, stubbing unrelated actions in this shared file.
  for (const [, name] of fs.readFileSync(path.join(__dirname, '../app/actions.ts'), 'utf8').matchAll(/from "([^"]+)"/g)) dependencies[name] = {};
  Object.assign(dependencies, {
    'next/navigation': { redirect: url => { throw new Error(`Unexpected redirect: ${url}`); } },
    'next/headers': { headers: async () => new Headers() },
    '@/lib/auth': { requireRole: async () => ({ username: 'test', role: 'admin' }) },
    '@/lib/log': { logEvent: async entry => logs.push(entry) },
    '@/lib/security': { hashAddress: () => 'test-hash' },
    '@/lib/db': { dbReady: async () => sql },
    '@/lib/qotd': { parseAnnouncementType: value => value || 'announcement', isValidAnnouncementDate: () => validDate, isValidFuturePacificDate: () => validDate },
    '@/lib/delivery-settings': { readDeliverySettings: async () => {
      if (deliveryError) throw new Error('Select a connected destination.');
      return { destination: 'live', webhookIds: [], removePings: true };
    } },
  });
  const actions = load('app/actions.ts', dependencies);
  const form = new FormData();
  form.set('checkedAnnouncements', 'yes');
  form.set('id', '00000000-0000-4000-8000-000000000001');
  form.set('scheduledDate', '2099-01-01');
  form.set('announcement', 'x'.repeat(1501));
  for (const name of ['submitQuestionAction', 'reviewQuestionAction', 'addApprovedQuestionAction']) {
    assert.match((await actions[name](form)).error, /length|1,500/);
  }
  form.set('announcement', 'A valid announcement');
  validDate = false;
  for (const name of ['submitQuestionAction', 'reviewQuestionAction', 'addApprovedQuestionAction']) {
    assert.match((await actions[name](form)).error, /date/);
  }
  validDate = true;
  deliveryError = true;
  for (const name of ['reviewQuestionAction', 'addApprovedQuestionAction']) {
    assert.match((await actions[name](form)).error, /connected destination/);
  }
  recent = 8;
  assert.match((await actions.submitQuestionAction(form)).error, /recently/);
  assert.equal(logs.length, 9);
}

async function formChecks() {
  const states = [], tasks = [];
  let actionCalls = 0;
  const { AnnouncementForm } = load('components/announcement-form.tsx', {
    react: { useState: () => ['', value => states.push(value)], useTransition: () => [false, task => tasks.push(task())] },
    'react/jsx-runtime': require('react/jsx-runtime'),
    'next/navigation': { unstable_rethrow: cause => { if (cause.digest) throw cause; } },
  });
  const NativeFormData = global.FormData;
  global.FormData = class {
    constructor(form, submitter) { this.values = { ...form.values, [submitter.name]: submitter.value }; }
    get(name) { return this.values[name]; }
  };
  try {
    const form = { values: { announcement: 'x'.repeat(1501), note: 'Keep this note', checkedAnnouncements: 'yes', scheduledDate: '2099-01-01' }, querySelector: () => ({ focus() {} }), reset: () => assert.fail('Draft must never be reset on errors') };
    const event = { preventDefault() {}, currentTarget: form, nativeEvent: { submitter: { name: 'intent', value: 'approve' } } };
    const render = action => AnnouncementForm({ action, children: 'fields' });
    let view = render(async () => { actionCalls++; });
    view.props.onSubmit(event);
    assert.equal(actionCalls, 0, 'Overlong rich text must be blocked before sending');
    assert.match(states.at(-1), /1,500/);
    form.values.announcement = 'Keep this announcement';
    const before = { ...form.values };
    view = render(async data => { assert.equal(data.get('intent'), 'approve'); return { error: 'The publish window passed.' }; });
    view.props.onSubmit(event);
    await Promise.all(tasks);
    assert.match(states.at(-1), /publish window/);
    assert.deepEqual(form.values, before);
    view = render(async () => { throw new Error('Network failed'); });
    view.props.onSubmit(event);
    await Promise.all(tasks);
    assert.match(states.at(-1), /draft is still here/);
    assert.deepEqual(form.values, before);
  } finally { global.FormData = NativeFormData; }
}
(async () => {
  await serverChecks();
  await formChecks();
  console.log('Announcement validation and draft-preservation checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
