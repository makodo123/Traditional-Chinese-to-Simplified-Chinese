const { test, expect } = require('./helpers');

test('Ctrl+Enter 轉換、Ctrl+K 清除、Ctrl+Z 復原；Esc 不會清除', async ({ app, page }) => {
    await app.open();
    await app.input.click();
    await page.keyboard.type('後面');
    await page.keyboard.press('Control+Enter');
    await expect(app.toast).toHaveText('⚡ 轉換完成');
    await page.keyboard.press('Control+k');
    await expect(app.input).toHaveValue('');
    await page.keyboard.press('Control+z');
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveValue('后面');
    await page.keyboard.press('Escape');
    await expect(app.input).toHaveValue('後面');
});

test('Ctrl+/ 顯示說明，期間快捷鍵不作用，可用 Esc 關閉', async ({ app, page }) => {
    await app.open();
    await app.input.fill('內容');
    await page.keyboard.press('Control+/');
    const help = page.getByRole('dialog', { name: '鍵盤快捷鍵' });
    await expect(help).toBeVisible();
    await expect(help).toContainText('立即轉換');
    await page.keyboard.press('Control+k');
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();
    await expect(app.input).toHaveValue('內容');
});

test('結果區 Ctrl+C：沒有選取時複製全部，有選取時交給瀏覽器', async ({ app, page }) => {
    await app.open();
    await app.input.fill('後面頭髮');
    await expect(app.output).toHaveValue('后面头发');
    await app.output.focus();
    expect(await app.dispatchKey({ key: 'c', ctrlKey: true })).toBe(true);
    await expect.poll(() => app.copied()).toEqual(['后面头发']);
    await page.evaluate(() => {
        document.getElementById('outputText').setSelectionRange(0, 2);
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
