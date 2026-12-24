const { test, expect, savedEntry, PLACEHOLDER, SAVED_KEY, HOUR } = require('./helpers');

test('重新開啟時恢復上次內容', async ({ app, page }) => {
    await app.open();
    await app.input.fill('頭髮');
    await expect(app.output).toHaveText('头发');
    await page.reload();
    await expect(app.input).toHaveValue('頭髮');
    await expect(app.output).toHaveText('头发');
    await expect(app.toast).toContainText('已恢復');
});

test('清除或手動刪光文字，都會刪除保存的內容', async ({ app, page }) => {
    await app.open();
    for (const remove of [() => app.clearBtn.click(), () => app.input.fill('')]) {
        await app.input.fill('機密');
        await expect.poll(async () => (await app.saved())?.input).toBe('機密');
        await remove();
        await expect.poll(() => app.saved()).toBeNull();
        await page.reload();
        await expect(app.input).toHaveValue('');
        await expect(app.output).toHaveText(PLACEHOLDER);
    }
});

test('離開頁面前的最後變更會保存或刪除', async ({ app, page }) => {
    await app.open();
    await app.input.fill('機密');
    await expect.poll(async () => (await app.saved())?.input).toBe('機密');
    const changeAndLeave = async (text) => {
        const loaded = page.waitForEvent('load');
        await page.evaluate((t) => {
            const input = document.getElementById('inputText');
            input.value = t;
            input.dispatchEvent(new Event('input'));
            setTimeout(() => location.reload());
        }, text);
        await loaded;
    };
    await changeAndLeave('');
    expect(await app.saved()).toBeNull();
    await expect(app.input).toHaveValue('');
    await changeAndLeave('新後面');
    await expect(app.input).toHaveValue('新後面');
    await expect(app.output).toHaveText('新后面');
});

test('超過 24 小時的內容與歷史會刪除', async ({ app, page }) => {
    await app.openWithStorage({
        ...savedEntry('後面', '后面', 26 * HOUR),
        ttos_history: JSON.stringify([{ input: 'a', output: 'a', timestamp: Date.now() - 26 * HOUR }]),
    });
    await expect(app.input).toHaveValue('');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('重新開啟不會延長 24 小時期限', async ({ app }) => {
    const entry = savedEntry('軟體', '软体', 20 * HOUR);
    app.engineDelay = 300; // 引擎晚於還原才就緒，會觸發重新轉換
    await app.openWithStorage(entry);
    await expect(app.output).toHaveText('软体');
    await app.convertBtn.click();
    expect((await app.saved()).timestamp).toBe(JSON.parse(entry[SAVED_KEY]).timestamp);
});

test('還原的結果與目前的用詞開關一致', async ({ app }) => {
    await app.openWithStorage({ ttos_phrase_mode: '1', ...savedEntry('軟體', '软体') });
    await expect(app.output).toHaveText('软件');
});

for (const [name, value] of Object.entries({
    'null': 'null',
    '不完整的 JSON': '{',
    '型別錯誤': '{"input":123,"output":456,"timestamp":9e99}',
    '沒有時間': '{"input":"x"}',
    '時間在未來': JSON.stringify({ input: 'x', output: 'x', timestamp: Date.now() + 720 * HOUR }),
})) {
    test(`損毀的保存資料會清掉：${name}`, async ({ app, page }) => {
        await app.openWithStorage({ [SAVED_KEY]: value });
        await expect(app.input).toHaveValue('');
        await expect(app.outputCount).toHaveText('0 字');
        expect(await page.evaluate((k) => localStorage.getItem(k), SAVED_KEY)).toBeNull();
    });
}

test('按上一頁返回時，結果與字數同步', async ({ app, page }) => {
    await app.open();
    await app.input.fill('後面');
    await expect(app.output).toHaveText('后面');
    await page.goto('/style.css');
    await page.goBack();
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveText('后面');
    await expect(app.inputCount).toHaveText('2 字');
});

test('空白分頁切換開關，不會刪除其他分頁保存的內容', async ({ app, page, context }) => {
    await app.open();
    const other = await context.newPage();
    await other.route(/jsdelivr|fonts\./, (r) => r.abort());
    await other.goto('/');
    await app.input.fill('後面');
    await expect.poll(async () => (await app.saved())?.input).toBe('後面');
    await other.locator('.phrase-toggle').click();
    expect((await app.saved()).input).toBe('後面');
});

test('localStorage 被封鎖時仍可使用', async ({ app, page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('denied', 'SecurityError'); },
        });
    });
    await app.open();
    await app.input.fill('軟體');
    await app.phraseLabel.click();
    await expect(app.output).toHaveText('软件');
    await app.clearBtn.click();
    await expect(app.input).toHaveValue('');
});

test('儲存空間已滿時仍可使用', async ({ app, page }) => {
    await page.addInitScript(() => {
        Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    });
    await app.open();
    await app.input.fill('後面');
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('✅ 已複製到剪貼簿');
});
