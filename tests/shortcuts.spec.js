const { test, expect } = require('./helpers');

test('Ctrl+Enter 轉換、Ctrl+K 清除、Ctrl+Z 復原、Esc 清除', async ({ app, page }) => {
    await app.open();
    await app.input.click();
    await page.keyboard.type('後面');
    await page.keyboard.press('Control+Enter');
    await expect(app.toast).toHaveText('⚡ 快速轉換完成');
    await page.keyboard.press('Control+k');
    await expect(app.input).toHaveValue('');
    await page.keyboard.press('Control+z');
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveText('后面');
    await page.keyboard.press('Escape');
    await expect(app.input).toHaveValue('');
});

test('Ctrl+/ 顯示說明', async ({ app, page }) => {
    await app.open();
    const dialog = page.waitForEvent('dialog').then(async (d) => {
        const message = d.message();
        await d.accept();
        return message;
    });
    await page.keyboard.press('Control+/');
    expect(await dialog).toContain('Ctrl+Enter：快速轉換');
});

test('結果區 Ctrl+C：沒有選取時複製全部，有選取時交給瀏覽器', async ({ app, page }) => {
    await app.open();
    await app.input.fill('後面頭髮');
    await expect(app.output).toHaveText('后面头发');
    await app.output.focus();
    expect(await app.dispatchKey({ key: 'c', ctrlKey: true })).toBe(true);
    await expect.poll(() => app.copied()).toEqual(['后面头发']);
    await page.evaluate(() => {
        const range = document.createRange();
        const text = document.getElementById('outputText').firstChild;
        range.setStart(text, 0);
        range.setEnd(text, 2);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
    });
    expect(await app.dispatchKey({ key: 'c', ctrlKey: true })).toBe(false);
    expect(await app.copied()).toHaveLength(1);
});

test('輸入法選字中，快捷鍵不會清空內容', async ({ app }) => {
    await app.open();
    await app.input.fill('內容');
    await app.input.focus();
    await app.dispatchKey({ key: 'Escape', isComposing: true });
    await app.dispatchKey({ key: 'Escape', keyCode: 229 });
    await app.dispatchKey({ key: 'k', ctrlKey: true, isComposing: true });
    await expect(app.input).toHaveValue('內容');
});

test('不攔截瀏覽器與 AltGr 的組合鍵', async ({ app }) => {
    await app.open();
    await app.input.fill('內容');
    await app.input.focus();
    expect(await app.dispatchKey({ key: 'k', ctrlKey: true, altKey: true })).toBe(false);
    expect(await app.dispatchKey({ key: 'K', ctrlKey: true, shiftKey: true })).toBe(false);
    await expect(app.input).toHaveValue('內容');
    await app.output.focus();
    expect(await app.dispatchKey({ key: 'C', ctrlKey: true, shiftKey: true })).toBe(false);
});

test('Mac：使用 ⌘，並保留系統的 Ctrl+K', async ({ app, page }) => {
    await app.setPlatform('MacIntel');
    await app.open();
    await expect(page.locator('kbd').first()).toHaveText('⌘');
    await app.input.fill('後面');
    await app.input.focus();
    await app.dispatchKey({ key: 'k', ctrlKey: true });
    await expect(app.input).toHaveValue('後面');
    await app.dispatchKey({ key: 'k', metaKey: true });
    await expect(app.input).toHaveValue('');
    await expect(app.toast).toContainText('⌘+Z');
    await app.dispatchKey({ key: 'z', metaKey: true });
    await expect(app.input).toHaveValue('後面');
});
