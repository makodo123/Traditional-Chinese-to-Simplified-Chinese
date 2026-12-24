const { defineConfig, devices } = require('@playwright/test');

const PORT = 8123;
const isCI = !!process.env.CI;

module.exports = defineConfig({
    testDir: 'tests',
    fullyParallel: true,
    forbidOnly: isCI, // 避免誤留 test.only 讓 CI 只跑一項
    retries: isCI ? 1 : 0,
    reporter: isCI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: `http://127.0.0.1:${PORT}/`,
        viewport: { width: 1280, height: 800 },
        trace: 'on-first-retry',
    },
    projects: [
        { name: 'chromium', use: { browserName: 'chromium' } },
        { name: 'firefox', use: { browserName: 'firefox' } },
        { name: 'webkit', use: { browserName: 'webkit' } },
        // 手機專用的測試（*.mobile.spec.js）另外用裝置模擬執行
        { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.js/ },
        { name: 'mobile-safari', use: { ...devices['iPhone 15'] }, testMatch: /mobile\.spec\.js/ },
    ].map((p) => (p.testMatch ? p : { ...p, testIgnore: /mobile\.spec\.js/ })),
    webServer: {
        command: 'node tests/server.js',
        env: { PORT: String(PORT) },
        url: `http://127.0.0.1:${PORT}/`,
        reuseExistingServer: !isCI,
    },
});
