const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');

// 與網站使用的 CDN 檔案相同（site.spec.js 會驗證雜湊一致），因此測試不依賴外部網路
const engine = (file) => {
    const filePath = path.join(__dirname, '..', 'node_modules', 'opencc-js', 'dist', 'umd', file);
    return {
        path: filePath,
        url: `https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/${file}`,
        body: fs.readFileSync(filePath, 'utf8'),
    };
};
const FORWARD = engine('t2cn.js'); // 繁 → 簡，開啟頁面時載入
const REVERSE = engine('cn2t.js'); // 簡 → 繁，需要時才載入

const SAVED_KEY = 'ttos_last_conversion';
const DEBOUNCE_WAIT = 200; // 大於 script.js 的 80 ms debounce，用於「確認沒有發生」的檢查

class App {
    constructor(page) {
        this.page = page;
        this.input = page.locator('#inputText');
        this.output = page.locator('#outputText');
        this.panels = page.locator('.panels');
        this.inputCount = page.locator('#inputCount');
        this.outputCount = page.locator('#outputCount');
        this.convertBtn = page.locator('#convertBtn');
        this.clearBtn = page.locator('#clearBtn');
        this.copyBtn = page.locator('#copyBtn'); // 簡體側
        this.copyTwBtn = page.locator('#copyTwBtn'); // 繁體側
        this.toast = page.locator('#toast');
        this.undoBtn = page.locator('.toast-action');
        this.phraseSwitch = page.locator('#phraseToggle');
        this.phraseLabel = page.locator('.phrase-toggle');
        this.punctLabel = page.locator('.punct-toggle');
        this.pasteTwBtn = page.locator('#pasteTwBtn');
        this.pasteCnBtn = page.locator('#pasteCnBtn');
        this.themeBtn = page.locator('#themeBtn');
        this.wordsBtn = page.locator('#wordsBtn');
        this.wordsCount = page.locator('#wordsCount');
        this.dialog = page.locator('#wordsDialog');
        this.usedWords = page.locator('#wordsList li');
        this.customWords = page.locator('#customList li');
        this.engine = 'ok'; // ok | fail | tampered
        this.reverseEngine = 'ok';
        this.engineDelay = 0;
        this.reverseDelay = 0;
        this.requests = []; // 對外部網站的請求
        this.errors = [];
        page.on('pageerror', (e) => this.errors.push(e.message));
        page.on('request', (r) => {
            if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1') this.requests.push(r.url());
        });
    }

    async setup() {
        await this.page.route('https://cdn.jsdelivr.net/**', async (route) => {
            const isReverse = route.request().url() === REVERSE.url;
            const delay = isReverse ? this.reverseDelay : this.engineDelay;
            if (delay) await new Promise((r) => setTimeout(r, delay));
            const state = isReverse ? this.reverseEngine : this.engine;
            if (state === 'fail') return route.abort();
            const { body } = isReverse ? REVERSE : FORWARD;
            return route.fulfill({
                contentType: 'text/javascript',
                headers: { 'access-control-allow-origin': '*' },
                body: state === 'tampered' ? `${body}\n// tampered` : body,
            });
        });
        // 固定平台，讓結果不受執行測試的作業系統影響
        await this.setPlatform('Win32');
        // 記錄寫入剪貼簿的內容：各瀏覽器讀取剪貼簿的權限規則不同
        await this.page.addInitScript(() => {
            window.__copied = [];
            window.__clipboard = '';
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: {
                    writeText: async (t) => { window.__copied.push(t); },
                    readText: async () => window.__clipboard,
                },
            });
        });
    }

    setClipboard(text) {
        return this.page.evaluate((t) => { window.__clipboard = t; }, text);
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
    async setText(text, side = this.input) {
        await side.evaluate((el, t) => {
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

    async addWord(source, target) {
        await this.page.getByLabel('原文').fill(source);
        await this.page.getByLabel('轉成').fill(target);
        await this.page.getByRole('button', { name: '儲存' }).click();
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

module.exports = { test, expect, savedEntry, FORWARD, REVERSE, SAVED_KEY, HOUR: 3600000 };
