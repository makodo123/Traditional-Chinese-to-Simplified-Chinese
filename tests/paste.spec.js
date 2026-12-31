const { test, expect } = require('./helpers');

test('貼上到繁體或簡體側，並立即轉換', async ({ app }) => {
    await app.open();
    await app.setClipboard('頭髮\r\n後面');
    await app.pasteTwBtn.click();
    await expect(app.input).toHaveValue('頭髮\n後面');
    await expect(app.output).toHaveValue('头发\n后面');
    await app.clearBtn.click();
    await app.setClipboard('软件');
    await app.pasteCnBtn.click();
    await expect(app.output).toHaveValue('软件');
    await expect(app.input).toHaveValue('軟件');
});

test('沒有內容時顯示「貼上」，有內容時改為「清除」', async ({ app }) => {
    await app.open();
    await expect(app.pasteTwBtn).toBeVisible();
    await expect(app.pasteCnBtn).toBeVisible();
    await expect(app.clearBtn).toBeHidden();
    await app.input.fill('後');
    await expect(app.output).toHaveValue('后');
    await expect(app.pasteTwBtn).toBeHidden();
    await expect(app.pasteCnBtn).toBeHidden();
    await expect(app.clearBtn).toBeVisible();
});

test('超過字數上限時截斷並告知', async ({ app }) => {
    await app.open();
    await app.setClipboard('貼'.repeat(10500));
    await app.pasteTwBtn.click();
    await expect(app.toast).toHaveText('🛑 超過 10,000 字上限，貼上內容的最後 500 字未加入');
    await expect(app.inputCount).toHaveText('10,000 字');
    await expect(app.outputCount).toHaveText('10,000 字');
});

test('剪貼簿是空的或不允許讀取時有提示', async ({ app, page }) => {
    await app.open();
    await app.pasteTwBtn.click();
    await expect(app.toast).toHaveText('⚠️ 剪貼簿沒有文字');
    await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('denied')); });
    await app.pasteTwBtn.click();
    await expect(app.toast).toHaveText('⚠️ 無法讀取剪貼簿，請在文字框按 Ctrl+V');
    await expect(app.input).toHaveValue('');
});

test('等待允許期間已自行輸入，不會被覆蓋', async ({ app, page }) => {
    await app.open();
    await page.evaluate(() => {
        navigator.clipboard.readText = () => new Promise((r) => { window.__allow = () => r('剪貼簿的內容'); });
    });
    await app.pasteTwBtn.click();
    await app.input.fill('自己打的');
    await page.evaluate(() => window.__allow());
    await app.settle();
    await expect(app.input).toHaveValue('自己打的');
});

test('瀏覽器不支援讀取剪貼簿時，不顯示「貼上」', async ({ app, page }) => {
    await page.addInitScript(() => { delete navigator.clipboard.readText; });
    await app.open();
    await expect(app.pasteTwBtn).toBeHidden();
    await expect(app.pasteCnBtn).toBeHidden();
});
