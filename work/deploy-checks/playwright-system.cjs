const playwright = require('./node_modules/playwright');
module.exports = { ...playwright, chromium: { launch: options => playwright.chromium.launch({ ...options, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }) } };
