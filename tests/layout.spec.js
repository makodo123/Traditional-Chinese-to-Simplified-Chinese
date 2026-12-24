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
    await expect(app.outputCount).toHaveText('9000 字');
    await expect(app.phraseLabel).toBeInViewport({ ratio: 1 });
    const bottomGap = () => app.output.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    await app.input.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect.poll(bottomGap).toBeLessThan(4);
    await app.input.evaluate((el) => { el.scrollTop = 0; });
    await expect.poll(() => app.output.evaluate((el) => el.scrollTop)).toBe(0);
});

test('初始提示文字沒有多餘縮排', async ({ app }) => {
    await app.open();
    expect(await app.output.evaluate((el) => el.textContent)).toBe('轉換結果將顯示在這裡...');
});

test('高對比模式下，輸入框有焦點框', async ({ app, page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit 不支援 forced-colors');
    await page.emulateMedia({ forcedColors: 'active' });
    await app.open();
    await app.input.click();
    await expect(app.input).toHaveCSS('outline-style', 'solid');
});

for (const state of ['空白', '有內容', '引擎失敗', '清除後']) {
    test(`無障礙掃描：${state}`, async ({ app, page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' }); // 避免掃到動畫中途的透明度
        if (state === '引擎失敗') app.engine = 'fail';
        await app.open();
        if (state !== '空白') {
            await app.input.fill('後面的軟體');
            await app.settle();
        }
        if (state === '清除後') await app.clearBtn.click();
        await app.settle();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    });
}

test.describe('停用 JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('顯示說明', async ({ page }) => {
        await page.route(/jsdelivr|fonts\./, (r) => r.abort());
        await page.goto('/');
        expect(await page.locator('.noscript-notice').boundingBox()).not.toBeNull();
    });
});
