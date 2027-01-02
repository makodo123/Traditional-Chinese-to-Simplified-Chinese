const { test, expect } = require('./helpers');

const DARK = 'rgb(12, 14, 20)';
const LIGHT = 'rgb(243, 245, 250)';
const background = (page) => page.locator('body');

for (const [system, before, after, toOther, back] of [
    ['dark', DARK, LIGHT, '切換為淺色模式', '切換為深色模式'],
    ['light', LIGHT, DARK, '切換為深色模式', '切換為淺色模式'],
]) {
    test(`系統為 ${system} 時切換並記住，切回後恢復跟隨系統`, async ({ app, page }) => {
        await page.emulateMedia({ colorScheme: system });
        await app.open();
        await expect(background(page)).toHaveCSS('background-color', before);
        await expect(app.themeBtn).toHaveAccessibleName(toOther);

        await app.themeBtn.click();
        await expect(background(page)).toHaveCSS('background-color', after);
        await expect(app.themeBtn).toHaveAccessibleName(back);
        await page.reload();
        await expect(background(page)).toHaveCSS('background-color', after);

        await app.themeBtn.click();
        await expect(background(page)).toHaveCSS('background-color', before);
        expect(await page.evaluate(() => localStorage.getItem('ttos_theme'))).toBeNull();
        await page.emulateMedia({ colorScheme: system === 'dark' ? 'light' : 'dark' });
        await expect(background(page)).toHaveCSS('background-color', after);
        await expect(app.themeBtn).toHaveAccessibleName(back);
    });
}

test('自行選擇後，不受系統切換影響', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    await app.themeBtn.click();
    await page.emulateMedia({ colorScheme: 'light' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(background(page)).toHaveCSS('background-color', LIGHT);
});

test('開啟時直接套用選擇的外觀，不會先顯示另一種', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => {
        // 在 <body> 一出現、尚未繪製時記錄背景色
        new MutationObserver((_, observer) => {
            if (!document.body) return;
            observer.disconnect();
            window.__firstBackground = getComputedStyle(document.body).backgroundColor;
        }).observe(document, { childList: true, subtree: true });
    });
    await app.openWithStorage({ ttos_theme: 'light' });
    expect(await page.evaluate(() => window.__firstBackground)).toBe(LIGHT);
});

test('其他分頁切換時同步', async ({ app, page, context }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    const other = await context.newPage();
    await other.emulateMedia({ colorScheme: 'dark' });
    await other.route(/jsdelivr/, (r) => r.abort());
    await other.goto('/');
    await other.locator('#themeBtn').click();
    await expect(background(page)).toHaveCSS('background-color', LIGHT);
});

test('無法保存或設定損毀時仍可切換', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.openWithStorage({ ttos_theme: '<x>' });
    await expect(background(page)).toHaveCSS('background-color', DARK);
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('denied', 'SecurityError'); },
        });
    });
    await app.open();
    await app.themeBtn.click();
    await expect(background(page)).toHaveCSS('background-color', LIGHT);
});

test('按鈕不會蓋到標題', async ({ app, page }) => {
    for (const width of [280, 320, 360, 390, 701, 1280]) {
        await page.setViewportSize({ width, height: 700 });
        await app.open();
        const button = await app.themeBtn.boundingBox();
        for (const part of ['.header h1', '.subtitle']) {
            const box = await page.locator(part).boundingBox();
            if (box) expect(box.x + box.width, `${part} @ ${width}px`).toBeLessThanOrEqual(button.x);
        }
    }
});
