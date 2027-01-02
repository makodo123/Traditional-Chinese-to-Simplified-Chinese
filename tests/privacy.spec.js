const { test, expect, savedEntry, FORWARD } = require('./helpers');

const storedText = (page) => page.evaluate(() => Object.values(localStorage).join('\n'));

test('除了轉換引擎，不向外部網站發出任何請求', async ({ app, page }) => {
    await app.open();
    // 涵蓋多種文字：網路字型會依出現的字分批下載，這裡確認不會發生
    await app.input.fill('癌症化療 離婚訴訟 龘靐齉 かな 한글 😀');
    await app.phraseLabel.click();
    await app.convertBtn.click();
    await app.copyBtn.click();
    await app.clearBtn.click();
    await app.undoBtn.click();
    await page.waitForLoadState('networkidle');
    expect(app.requests).toEqual([FORWARD.url]) /* 沒有輸入簡體時，不下載反向字典 */;
});

test('清除或刪光文字後，本機不留下任何原文或結果', async ({ app, page }) => {
    await app.open();
    for (const remove of [() => app.clearBtn.click(), () => app.input.fill('')]) {
        await app.input.fill('機密後面');
        await app.convertBtn.click();
        await app.copyBtn.click();
        expect(await storedText(page)).toContain('機密後面');
        await remove();
        await expect.poll(() => storedText(page)).not.toMatch(/機密|机密/);
    }
});

test('刪除舊版留下的歷史記錄與使用次數', async ({ app, page }) => {
    await app.openWithStorage({
        ttos_history: JSON.stringify([{ input: '機密', output: '机密', timestamp: Date.now() }]),
        ttos_shortcuts_convert: '3',
        ttos_phrase_mode: '1',
    });
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['ttos_phrase_mode']);
});

test('清除超過 1 分鐘後，無法再用復原找回', async ({ app, page }) => {
    await page.clock.install();
    await app.open();
    const clear = async () => {
        await app.input.fill('機密');
        await expect(app.output).toHaveValue('机密');
        await app.clearBtn.click();
    };
    await clear();
    await page.clock.fastForward(50000);
    await page.keyboard.press('Control+z');
    await expect(app.input).toHaveValue('機密'); // 1 分鐘內仍可復原
    await clear();
    await page.clock.fastForward(61000);
    await page.keyboard.press('Control+z');
    await app.settle();
    await expect(app.input).toHaveValue('');
});

test('過期的內容不會因為按上一頁而又出現', async ({ app, page }) => {
    // 以 cookie 調整時間，讓從瀏覽器快取恢復的頁面（WebKit）也讀得到。
    // 必須由頁面設定：WebKit 恢復的頁面讀不到 context.addCookies 設定的值
    await page.addInitScript(() => {
        const now = Date.now.bind(Date);
        Date.now = () => now() + Number((document.cookie.match(/skew=(\d+)/) || [])[1] || 0);
    });
    await app.open();
    await app.input.fill('機密');
    await expect.poll(async () => (await app.saved())?.input).toBe('機密');
    await page.goto('/style.css');
    await page.evaluate(() => { document.cookie = 'skew=90000000; path=/'; }); // 25 小時後
    await page.goBack();
    expect(await page.evaluate(() => document.cookie), '時間必須已調整').toContain('skew=90000000');
    await expect(app.input).toHaveValue('');
    await expect.poll(() => app.saved()).toBeNull();
});

test('不讓瀏覽器翻譯或雲端寫作建議處理內容', async ({ app }) => {
    await app.open();
    await expect(app.input).toHaveAttribute('writingsuggestions', 'false');
    for (const area of [app.input, app.output]) await expect(area).toHaveAttribute('translate', 'no');
});

test('複製尚未完成就清除，內容不會再寫回歷史', async ({ app, page }) => {
    await app.open();
    await page.evaluate(() => {
        navigator.clipboard.writeText = () => new Promise((r) => { window.__finishCopy = r; });
    });
    await app.input.fill('機密');
    await app.copyBtn.click();
    await app.clearBtn.click();
    await page.evaluate(() => window.__finishCopy());
    await expect(app.toast).toHaveText('✅ 已複製到剪貼簿');
    expect(await storedText(page)).not.toContain('機密');
});

test('被其他頁面嵌入時，不顯示先前保存的內容', async ({ app, page }) => {
    await app.openWithStorage(savedEntry('機密', '机密'));
    await expect(app.input).toHaveValue('機密');
    await page.goto('/style.css');
    await page.evaluate(() => {
        const frame = document.createElement('iframe');
        frame.src = '/';
        document.documentElement.append(frame);
    });
    const frame = page.frameLocator('iframe');
    await frame.locator('#inputText').fill('後面');
    await expect(frame.locator('#outputText')).toHaveValue('后面'); // 仍可使用
    await frame.locator('#inputText').evaluate(() => { location.reload(); });
    await expect(frame.locator('#outputText')).toHaveValue('');
    await expect(frame.locator('#inputText')).toHaveValue('');
});

test('CSP 只允許指定的引擎檔案，不允許 CDN 上的其他套件', async ({ app, page }) => {
    await app.open();
    const load = (url) => page.evaluate((src) => new Promise((resolve) => {
        document.addEventListener('securitypolicyviolation', (e) => resolve(`blocked: ${e.effectiveDirective}`));
        const script = document.createElement('script');
        script.src = src;
        script.onload = () => resolve('loaded');
        document.body.append(script);
    }), url);
    expect(await load('https://cdn.jsdelivr.net/npm/is-odd@3.0.1/index.js')).toMatch(/^blocked: script-src/);
});

test('CSP 阻擋行內腳本與對外連線', async ({ app, page }) => {
    await app.open();
    const result = await page.evaluate(async () => {
        const script = document.createElement('script');
        script.textContent = 'window.__inline = true';
        document.body.append(script);
        const violation = new Promise((resolve) => {
            document.addEventListener('securitypolicyviolation', (e) => {
                if (e.effectiveDirective === 'connect-src') resolve(true);
            });
        });
        fetch('https://example.com/').catch(() => {});
        return { inline: !!window.__inline, blocked: await violation };
    });
    expect(result).toEqual({ inline: false, blocked: true });
});

test('瀏覽器空間不足而無法保存時，不留下先前的內容', async ({ app, page }) => {
    await app.open();
    await app.setText('機密後面');
    await expect.poll(() => storedText(page)).toContain('機密後面');
    await page.evaluate(() => {
        Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    });
    await app.setText('新的內容');
    await expect.poll(() => storedText(page)).not.toMatch(/機密|机密/);
});

test('被其他網頁嵌入時，不會覆蓋或刪除使用者保存的內容', async ({ app, page }) => {
    await app.open();
    await app.setText('我保存的內容');
    await expect.poll(() => storedText(page)).toContain('我保存的內容');
    const before = await page.evaluate(() => localStorage.getItem('ttos_last_conversion'));

    await page.goto('/style.css'); // 同網域的空白頁面，沒有 CSP
    await page.evaluate(() => {
        document.body.innerHTML = '<iframe src="/" width="900" height="700"></iframe>';
    });
    const frame = page.frameLocator('iframe');
    await frame.locator('#inputText').fill('後面');
    await expect(frame.locator('#outputText')).toHaveValue('后面'); // 轉換功能照常
    expect(await page.evaluate(() => localStorage.getItem('ttos_last_conversion'))).toBe(before);
    await frame.locator('#clearBtn').click();
    await expect(frame.locator('#outputText')).toHaveValue('');
    expect(await page.evaluate(() => localStorage.getItem('ttos_last_conversion'))).toBe(before);
});
