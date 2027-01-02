const { AxeBuilder } = require('@axe-core/playwright');
const { test, expect } = require('./helpers');

for (const width of [280, 320, 390, 700, 701, 1024, 1920]) {
    test(`寬度 ${width}px 沒有水平溢出`, async ({ app, page }) => {
        await page.setViewportSize({ width, height: 700 });
        await app.open();
        await app.input.fill(`https://example.com/${'x'.repeat(300)}`);
        await app.settle();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
}

test('長文在面板內捲動，開關保持可見，左右同步', async ({ app, page }) => {
    await app.open();
    await app.setText('後面的內容\n'.repeat(1500));
    await expect(app.outputCount).toHaveText('9,000 字');
    await expect(app.phraseLabel).toBeInViewport({ ratio: 1 });
    const bottomGap = () => app.output.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    await app.input.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect.poll(bottomGap).toBeLessThan(4);
    await app.input.evaluate((el) => { el.scrollTop = 0; });
    await expect.poll(() => app.output.evaluate((el) => el.scrollTop)).toBe(0);
});

test('小筆電不必捲動就看得到所有內容', async ({ app, page }) => {
    await page.setViewportSize({ width: 1366, height: 657 });
    await app.open();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test('左右面板的標題列與頁尾對齊', async ({ app, page }) => {
    for (const width of [820, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await app.open();
        for (const part of ['.panel-header', '.panel-footer']) {
            const [left, right] = await page.locator(part).evaluateAll((els) => els.map((e) => {
                const { top, height } = e.getBoundingClientRect();
                return [top, height];
            }));
            expect(left, `${part} @ ${width}px`).toEqual(right);
        }
    }
});

test('外觀跟隨系統的深色或淺色設定，切換時立即更新', async ({ app, page }) => {
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    expect(await background()).toBe('rgb(12, 14, 20)');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(background).toBe('rgb(243, 245, 250)');
});

test('有結果時突顯「複製」；沒有內容時不顯示「清除」', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    await expect(app.clearBtn).toBeHidden();
    await expect(app.copyBtn).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await app.input.fill('後面');
    await expect(app.clearBtn).toBeVisible();
    await expect(app.copyBtn).toHaveCSS('background-color', 'rgb(108, 138, 255)');
});

test('初始提示文字沒有多餘縮排', async ({ app }) => {
    await app.open();
    await expect(app.output).toHaveValue('');
    await expect(app.output).toHaveAttribute('placeholder', /^轉換結果會顯示在這裡/);
});

test('高對比模式下，輸入框有焦點框', async ({ app, page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit 不支援 forced-colors');
    await page.emulateMedia({ forcedColors: 'active' });
    await app.open();
    await app.input.click();
    await expect(app.input).toHaveCSS('outline-style', 'solid');
});

for (const colorScheme of ['dark', 'light']) for (const state of ['空白', '有內容', '已複製', '字數已滿', '引擎失敗', '清除後', '用詞清單', '快捷鍵說明']) {
    test(`無障礙掃描：${colorScheme === 'dark' ? '深色' : '淺色'}、${state}`, async ({ app, page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); // 避免掃到動畫中途的透明度
        if (state === '引擎失敗') app.engine = 'fail';
        await app.open();
        if (state !== '空白') {
            await app.input.fill('後面的軟體');
            await app.settle();
        }
        if (state === '字數已滿') await app.setText('字'.repeat(50000));
        if (state === '已複製') await app.copyBtn.click();
        if (state === '清除後') await app.clearBtn.click();
        if (state === '快捷鍵說明') await page.keyboard.press('Control+/');
        if (state === '用詞清單') {
            await app.phraseLabel.click();
            await app.input.fill('軟體和網路');
            await expect(app.wordsCount).toHaveText('2');
            await app.wordsBtn.click();
            await app.addWord('甲', '乙');
        }
        await app.settle();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    });
}

test.describe('停用 JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('顯示說明', async ({ page }) => {
        await page.route(/jsdelivr/, (r) => r.abort());
        await page.goto('/');
        expect(await page.locator('.noscript-notice').boundingBox()).not.toBeNull();
    });
});
