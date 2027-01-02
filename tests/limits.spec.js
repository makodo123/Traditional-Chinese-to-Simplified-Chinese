const { test, expect } = require('./helpers');

const FULL = '🛑 已達字數上限 50,000 字';

test.beforeEach(({ app }) => app.open());

test('字數顏色與提示門檻', async ({ app }) => {
    for (const [length, level, toast] of [
        [25000, '', null],
        [25001, 'warning', null],
        [40000, 'warning', null],
        [40001, 'danger', '⚠️ 字數接近上限 (40,001 / 50,000)'],
        [50000, 'limit', FULL],
    ]) {
        await app.setText('');
        await app.toast.evaluate((el) => { el.textContent = ''; });
        await app.setText('字'.repeat(length));
        await expect(app.inputCount).toHaveClass(`char-count ${level}`.trim());
        await expect(app.toast).toHaveText(toast || '');
    }
});

test('貼上超過上限時，告知有多少字未加入', async ({ app, page, browserName }) => {
    test.skip(browserName !== 'chromium', '其他瀏覽器無法在測試中授權剪貼簿');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate(async () => {
        delete navigator.clipboard; // 移除測試替身，使用真正的剪貼簿
        await navigator.clipboard.writeText('貼'.repeat(52000));
    });
    await app.input.focus();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(app.toast).toHaveText('🛑 超過 50,000 字上限，貼上內容的最後 2,000 字未加入');
    await expect(app.inputCount).toHaveText('50,000 字');
    await expect(app.outputCount).toHaveText('50,000 字');
});

test('已滿時繼續打字會提示原因', async ({ app, page }) => {
    await app.setText('字'.repeat(50000));
    await app.toast.evaluate((el) => { el.textContent = ''; });
    await app.input.focus();
    await page.keyboard.type('a');
    await expect(app.toast).toHaveText(FULL);
    await expect(app.inputCount).toHaveText('50,000 字');
});

test('截斷時不會把 emoji 切成半個', async ({ app }) => {
    await app.setText('字'.repeat(49999) + '😀');
    await expect(app.input).toHaveValue('字'.repeat(49999));
});

for (const [start, tail] of [[49999, '字中'], [50000, '字字']]) {
    test(`${start} 字時用注音輸入，不會留下注音符號`, async ({ app, page, browserName }) => {
        test.skip(browserName !== 'chromium', '只有 Chromium 能模擬輸入法組字');
        await app.input.evaluate((el, n) => {
            el.value = '字'.repeat(n);
            el.focus();
            el.setSelectionRange(n, n);
        }, start);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.imeSetComposition', { text: 'ㄓㄨㄥ', selectionStart: 3, selectionEnd: 3 });
        await app.settle();
        await cdp.send('Input.insertText', { text: '中' });
        await expect(app.toast).toHaveText(FULL);
        await expect(app.inputCount).toHaveText('50,000 字');
        expect((await app.input.inputValue()).slice(-2)).toBe(tail);
    });
}
