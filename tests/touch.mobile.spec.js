const { test, expect } = require('./helpers');

test('清除後可點「復原」，且不會彈出鍵盤', async ({ app }) => {
    await app.open();
    await app.input.fill('後面');
    await app.clearBtn.tap();
    await expect(app.input).toHaveValue('');
    await expect(app.input).not.toBeFocused();
    await app.undoBtn.tap();
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveText('后面');
});

test('長文時頁面高度受控，輸入區會長高', async ({ app, page }) => {
    await app.open();
    await app.setText('後面的內容'.repeat(2000));
    await expect(app.outputCount).toHaveText('10000 字');
    const [ratio, input, output] = await page.evaluate(() => [
        document.documentElement.scrollHeight / window.innerHeight,
        document.getElementById('inputText').clientHeight,
        document.getElementById('outputText').clientHeight,
    ]);
    expect(ratio).toBeLessThan(2.5);
    expect(input).toBeGreaterThan(200);
    expect(output).toBeGreaterThan(200);
});

test('提示訊息不會被擠成半個螢幕寬，也不超出畫面', async ({ app, page }) => {
    await app.open();
    await app.phraseLabel.tap();
    await expect(app.toast).toHaveClass(/show/);
    const box = await app.toast.boundingBox();
    const { width } = page.viewportSize();
    expect(box.width).toBeGreaterThan(width * 0.7);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
});

test('螢幕鍵盤開啟時，提示移到鍵盤上方（模擬）', async ({ app, page }) => {
    await page.addInitScript(() => {
        const viewport = new EventTarget();
        Object.assign(viewport, { offsetTop: 0, height: 0 });
        Object.defineProperty(window, 'visualViewport', { value: viewport });
    });
    await app.open();
    const setKeyboard = (height) => page.evaluate((h) => {
        window.visualViewport.height = window.innerHeight - h;
        window.visualViewport.dispatchEvent(new Event('resize'));
    }, height);
    await setKeyboard(300);
    await expect(app.toast).toHaveCSS('margin-bottom', '300px');
    await setKeyboard(0);
    await expect(app.toast).toHaveCSS('margin-bottom', '0px');
});

test('按鈕的觸控範圍至少 44px', async ({ app }) => {
    await app.open();
    for (const button of [app.clearBtn, app.copyBtn]) {
        const box = await button.boundingBox();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
});
