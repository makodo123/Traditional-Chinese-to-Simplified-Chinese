const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');

// 與網站使用的 CDN 檔案相同（site.spec.js 會驗證雜湊一致），因此測試不依賴外部網路
const ENGINE_PATH = path.join(__dirname, '..', 'node_modules', 'opencc-js', 'dist', 'umd', 't2cn.js');
const ENGINE = fs.readFileSync(ENGINE_PATH, 'utf8');

const PLACEHOLDER = '轉換結果將顯示在這裡...';
const SAVED_KEY = 'ttos_last_conversion';
const DEBOUNCE_WAIT = 200; // 大於 script.js 的 80 ms debounce，用於「確認沒有發生」的檢查

class App {
    constructor(page) {
        this.page = page;
        this.input = page.locator('#inputText');
        this.output = page.locator('#outputText');
        this.inputCount = page.locator('#inputCount');
        this.outputCount = page.locator('#outputCount');
        this.convertBtn = page.locator('#convertBtn');
        this.clearBtn = page.locator('#clearBtn');
        this.copyBtn = page.locator('#copyBtn');
        this.toast = page.locator('#toast');
        this.undoBtn = page.locator('.toast-action');
        this.phraseSwitch = page.locator('#phraseToggle');
        this.phraseLabel = page.locator('.phrase-toggle');
        this.engine = 'ok'; // ok | fail | tampered
        this.engineDelay = 0;
        this.fonts = 'fail'; // fail | ok | hang
        this.errors = [];
        page.on('pageerror', (e) => this.errors.push(e.message));
    }

    async setup() {
        await this.page.route('https://cdn.jsdelivr.net/**', async (route) => {
            if (this.engineDelay) await new Promise((r) => setTimeout(r, this.engineDelay));
            if (this.engine === 'fail') return route.abort();
            return route.fulfill({
                contentType: 'text/javascript',
                headers: { 'access-control-allow-origin': '*' },
                body: this.engine === 'tampered' ? `${ENGINE}\n// tampered` : ENGINE,
            });
        });
        await this.page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => {
            if (this.fonts === 'hang') return undefined; // 永不回應
            if (this.fonts === 'fail') return route.abort();
            return route.fulfill({ contentType: 'text/css', body: '@font-face{font-family:t;src:local(t)}' });
        });
        // 固定平台，讓結果不受執行測試的作業系統影響
        await this.setPlatform('Win32');
        // 記錄寫入剪貼簿的內容：各瀏覽器讀取剪貼簿的權限規則不同
        await this.page.addInitScript(() => {
            window.__copied = [];
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: { writeText: async (t) => { window.__copied.push(t); } },
            });
        });
    }

    setPlatform(platform) {
        return this.page.addInitScript((p) => {
            Object.defineProperty(navigator, 'platform', { configurable: true, get: () => p });
        }, platform);
    }

    async open(options) {
        await this.page.goto('/', options);
    }

    // 先寫入 localStorage 再開啟頁面，模擬「之前用過」
    async openWithStorage(values) {
        await this.page.goto('/style.css');
        await this.page.evaluate((v) => Object.assign(localStorage, v), values);
        await this.open();
    }

    // 直接設定內容並觸發 input：用於長文，避免逐字輸入
    async setText(text) {
        await this.input.evaluate((el, t) => {
            el.value = t;
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }, text);
    }

    saved() {
        return this.page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SAVED_KEY);
    }

    history() {
        return this.page.evaluate(() => window.TtoS.getHistory().map((h) => [h.input, h.output]));
    }

    copied() {
        return this.page.evaluate(() => window.__copied);
    }

    dispatchKey(init) {
        return this.page.evaluate((i) => {
            const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...i });
            document.activeElement.dispatchEvent(e);
            return e.defaultPrevented;
        }, init);
    }

    settle() {
        return this.page.waitForTimeout(DEBOUNCE_WAIT);
    }
}

const test = base.extend({
    app: async ({ page }, use) => {
        const app = new App(page);
        await app.setup();
        await use(app);
        expect(app.errors, '頁面不應有未處理的例外').toEqual([]);
    },
});

const savedEntry = (input, output, ageMs = 600000) => ({
    [SAVED_KEY]: JSON.stringify({ input, output, timestamp: Date.now() - ageMs }),
});

module.exports = { test, expect, savedEntry, ENGINE_PATH, PLACEHOLDER, SAVED_KEY, HOUR: 3600000 };
