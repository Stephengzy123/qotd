const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname, '..');
const sources = {};
for (const [name, pkg, file] of [
  ['react', 'react', 'react.production.js'],
  ['react/jsx-runtime', 'react', 'react-jsx-runtime.production.js'],
  ['react-dom', 'react-dom', 'react-dom.production.js'],
  ['react-dom/client', 'react-dom', 'react-dom-client.production.js'],
  ['scheduler', 'scheduler', 'scheduler.production.js'],
]) sources[name] = fs.readFileSync(path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'cjs', file), 'utf8');
for (const file of ['lib/discord-rich-text.ts', 'components/rich-text-editor.tsx', 'components/markdown-editor.tsx', 'components/discord-preview.tsx']) {
  sources[`@/${file.replace(/\.tsx?$/, '')}`] = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
}
const bundle = `(() => { const sources = ${JSON.stringify(sources)}, cache = {};
function require(name) {
  if (cache[name]) return cache[name].exports;
  const module = cache[name] = { exports: {} };
  if (!sources[name]) throw Error('Missing module ' + name);
  new Function('require', 'module', 'exports', sources[name])(require, module, module.exports);
  return module.exports;
}
window.converters = require('@/lib/discord-rich-text');
const React = require('react');
const { MarkdownEditor } = require('@/components/markdown-editor');
const { DiscordMarkdown } = require('@/components/discord-preview');
function App() {
  const [text, setText] = React.useState('');
  return React.createElement(React.Fragment, null,
    React.createElement(MarkdownEditor, { id: 'editor', name: 'announcement', value: text, onChange: setText }),
    React.createElement('output', {id: 'markdown'}, text),
    React.createElement('div', {id: 'preview'}, React.createElement(DiscordMarkdown, {value: text})));
}
require('react-dom/client').createRoot(document.getElementById('root')).render(React.createElement(App)); })();`;

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: bundle });
    const editor = page.locator('[contenteditable]');
    await editor.waitFor();
    async function paste(html, plain = '') {
      await editor.focus();
      await page.evaluate(({ html, plain }) => {
        const editor = document.querySelector('[contenteditable]');
        const range = document.createRange(); range.selectNodeContents(editor);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/html', html); clipboardData.setData('text/plain', plain);
        editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
      }, {html, plain});
    }
    await paste('<p><strong>Important</strong> <a href="https://example.com/info">Read this</a> and <em>remember</em>.</p>');
    await page.waitForFunction(() => document.querySelector('#markdown').textContent.includes('[Read this]'));
    assert.equal(await page.locator('#markdown').textContent(), '**Important** [Read this](https://example.com/info) and *remember*.');
    assert.equal(await editor.locator('a').getAttribute('href'), 'https://example.com/info');
    const copied = await editor.innerHTML();
    await paste(copied);
    assert.equal(await page.locator('#markdown').textContent(), '**Important** [Read this](https://example.com/info) and *remember*.');
    assert.equal(await editor.locator('strong').textContent(), 'Important');
    await paste('<ol><li>First</li><li>Second</li><li>Third</li></ol>');
    assert.equal(await page.locator('#markdown').textContent(), '1. First\n2. Second\n3. Third');
    assert.equal(await page.locator('#preview').innerText(), '1. First\n2. Second\n3. Third');
    await page.getByRole('tab', { name: 'Discord markup' }).click();
    assert.equal(await page.locator('textarea[name=announcement]').inputValue(), '1. First\n2. Second\n3. Third');
    await page.getByRole('tab', { name: 'Regular writing' }).click();
    assert.equal(await editor.locator('li').count(), 3);
    await editor.focus();
    await page.evaluate(() => {
      const range = document.createRange(); range.selectNodeContents(document.querySelector('[contenteditable]'));
      range.collapse(false);
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    });
    await page.keyboard.press('Enter');
    await page.keyboard.type('Fourth');
    assert.match(await page.locator('#markdown').textContent(), /4\. Fourth$/);
    const checks = await page.evaluate(() => {
      const {htmlToMarkdown, markdownToHtml, clipboardHtmlToMarkdown} = window.converters;
      const roundTrip = text => { const root = document.createElement('div'); root.innerHTML = markdownToHtml(text); return htmlToMarkdown(root); };
      return {
        numbered: roundTrip('4. Fourth\n5. Fifth\n9. Ninth'),
        nested: roundTrip('1. First\n  - Nested\n2. Second'),
        paragraphs: clipboardHtmlToMarkdown('<ol start="3"><li><p>Three</p><p>More detail</p></li><li value="7">Seven</li></ol>'),
        unsafe: markdownToHtml(clipboardHtmlToMarkdown('<script>bad()</script><style>body{color:red}</style><iframe src="https://example.com"></iframe><img src=x onerror="bad()"><a href="javascript:bad()" onclick="bad()">Plain</a><b>Safe</b>')),
        styled: clipboardHtmlToMarkdown('<span style="font-weight:700;font-style:italic;text-decoration:underline">Styled</span>'),
        parentheses: roundTrip(clipboardHtmlToMarkdown('<a href="https://example.com/a(b)">A [link]</a>')),
      };
    });
    assert.equal(checks.numbered, '4. Fourth\n5. Fifth\n9. Ninth');
    assert.equal(checks.nested, '1. First\n  - Nested\n2. Second');
    assert.equal(checks.paragraphs, '3. Three\n  More detail\n7. Seven');
    assert.doesNotMatch(checks.unsafe, /script|iframe|onerror|onclick|javascript:|bad\(\)|body\{/);
    assert.match(checks.unsafe, /<strong>Safe<\/strong>/);
    assert.equal(checks.styled, '__***Styled***__');
    assert.equal(checks.parentheses, '[A \\[link\\]](https://example.com/a%28b%29)');
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: bundle });
    await editor.waitFor();
    await paste('', 'Plain text\nSecond line');
    assert.equal(await page.locator('#markdown').textContent(), 'Plain text\nSecond line');
    assert.deepEqual(errors, []);
    console.log('Rich text browser checks passed: formatted paste, links, copy/paste, modes, numbered and nested lists, list starts, plain text, and sanitized HTML.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
