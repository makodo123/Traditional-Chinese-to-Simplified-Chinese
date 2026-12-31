const { test, expect, FORWARD, REVERSE, SAVED_KEY } = require('./helpers');

// 在簡體那一側輸入，轉換成繁體

test('輸入簡體，繁體那一側即時更新，保留換行', async ({ app, page }) => {
    await app.open();
    await app.output.click();
    await page.keyboard.type('头发');
    await page.keyboard.press('Enter');
    await page.keyboard.type('后面');
    await expect(app.input).toHaveValue('頭髮\n後面');
    await expect(app.output).toHaveValue('头发\n后面');
    await expect(app.inputCount).toHaveText('5 字');
    await expect(app.outputCount).toHaveText('5 字');
});

test('用詞開關套用到簡轉繁，切換時不改動輸入的簡體', async ({ app }) => {
    await app.open();
    await app.output.fill('软件和网络');
    await expect(app.input).toHaveValue('軟件和網絡');
    await app.phraseLabel.click();
    await expect(app.input).toHaveValue('軟體和網路');
    await expect(app.toast).toContainText('软件→軟體');
    await app.phraseLabel.click();
    await expect(app.input).toHaveValue('軟件和網絡');
    await expect(app.output).toHaveValue('软件和网络');
});

test('反向字典只在輸入簡體時下載一次，且不影響繁轉簡', async ({ app }) => {
    await app.open();
    await app.input.fill('後面');
    await expect(app.output).toHaveValue('后面');
    expect(app.requests).toEqual([FORWARD.url]);
    await app.output.fill('头发');
    await expect(app.input).toHaveValue('頭髮');
    await app.output.fill('发展');
    await expect(app.input).toHaveValue('發展');
    expect(app.requests).toEqual([FORWARD.url, REVERSE.url]);
    await app.input.fill('皇后');
    await expect(app.output).toHaveValue('皇后');
});

test('突顯結果那一側的複製，箭頭名稱跟著改變', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await app.open();
    const accent = 'rgb(108, 138, 255)';
    await app.input.fill('後面');
    await expect(app.copyBtn).toHaveCSS('background-color', accent);
    await expect(app.copyTwBtn).not.toHaveCSS('background-color', accent);
    await expect(app.convertBtn).toHaveAccessibleName('轉換：繁體 → 簡體');
    await app.output.fill('头发');
    await expect(app.copyTwBtn).toHaveCSS('background-color', accent);
    await expect(app.copyBtn).not.toHaveCSS('background-color', accent);
    await expect(app.convertBtn).toHaveAccessibleName('轉換：簡體 → 繁體');
});

test('兩側都能複製，歷史只記錄複製結果', async ({ app }) => {
    await app.open();
    await app.output.fill('后面');
    await expect(app.input).toHaveValue('後面');
    await app.copyBtn.click();
    await expect.poll(() => app.copied()).toEqual(['后面']);
    expect(await app.history()).toEqual([]);
    await app.copyTwBtn.click();
    await expect.poll(() => app.copied()).toEqual(['后面', '後面']);
    expect(await app.history()).toEqual([['后面', '後面']]);
    await expect(app.copyTwBtn.locator('.copy-label')).toHaveText('已複製');
});

test('改在另一側輸入時，可以復原原本的文字', async ({ app, page }) => {
    await app.open();
    await app.input.fill('臺灣的軟體');
    await expect(app.output).toHaveValue('台湾的软体');
    await app.output.click();
    await page.keyboard.press('End');
    await page.keyboard.type('好');
    await expect(app.toast).toContainText('已改為簡體 → 繁體');
    await expect(app.input).toHaveValue(/好$/);
    await app.undoBtn.click();
    await expect(app.input).toHaveValue('臺灣的軟體');
    await expect(app.output).toHaveValue('台湾的软体');
});

test('清除與復原適用於簡體輸入', async ({ app, page }) => {
    await app.open();
    await app.output.fill('后面');
    await expect(app.input).toHaveValue('後面');
    await app.output.focus();
    await page.keyboard.press('Escape');
    await expect(app.input).toHaveValue('');
    await expect(app.output).toHaveValue('');
    expect(await app.saved()).toBeNull();
    await page.keyboard.press('Control+z');
    await expect(app.output).toHaveValue('后面');
    await expect(app.input).toHaveValue('後面');
});

test('重新開啟時，恢復簡體輸入與方向', async ({ app, page }) => {
    await app.open();
    await app.output.fill('头发');
    await expect(app.input).toHaveValue('頭髮');
    app.requests.length = 0;
    await page.reload();
    await expect(app.output).toHaveValue('头发');
    await expect(app.input).toHaveValue('頭髮');
    await expect(app.panels).toHaveAttribute('data-source', 'cn');
    expect(app.requests).toEqual([FORWARD.url]); // 只是檢視時不需要下載字典
    await app.phraseLabel.click();
    await expect(app.input).toHaveValue('頭髮');
});

test('下載字典期間有提示，完成後自動轉換', async ({ app }) => {
    app.reverseDelay = 800;
    await app.open();
    await app.output.fill('头发');
    await expect(app.input).toHaveAttribute('placeholder', /正在下載字典/);
    await expect(app.input).toHaveValue('頭髮');
});

test('字典下載失敗時可復原原文，也可按轉換重試', async ({ app }) => {
    app.reverseEngine = 'fail';
    await app.open();
    await app.input.fill('重要的繁體原文');
    await expect(app.output).toHaveValue('重要的繁体原文');
    await app.output.fill('头发');
    await expect(app.input).toHaveAttribute('placeholder', /簡轉繁字典載入失敗/);
    expect((await app.saved()).input).toBe('头发');
    await app.undoBtn.click();
    await expect(app.input).toHaveValue('重要的繁體原文');
    await app.output.fill('头发');
    app.reverseEngine = 'ok';
    await app.convertBtn.click();
    await expect(app.input).toHaveValue('頭髮');
});

test('反向字典遭竄改時拒絕執行', async ({ app }) => {
    app.reverseEngine = 'tampered';
    await app.open();
    await app.output.fill('头发');
    await expect(app.input).toHaveAttribute('placeholder', /簡轉繁字典載入失敗/);
    await expect(app.input).toHaveValue('');
});

for (const [name, typed, result] of [['繁體', 'input', 'output'], ['簡體', 'output', 'input']]) {
    test(`網路慢時，程式載入完成前輸入的${name}也會轉換`, async ({ app, page }) => {
        await page.route('**/script.js', async (route) => {
            await new Promise((r) => setTimeout(r, 700));
            await route.continue();
        });
        await app.open({ waitUntil: 'commit' });
        await app[typed].fill('A');
        expect(await page.evaluate(() => typeof window.TtoS)).toBe('undefined'); // 確認程式尚未執行
        await expect(app[result]).toHaveValue('A');
    });
}

test('反向字典比主引擎先載入時，兩個方向都正常', async ({ app }) => {
    app.engineDelay = 1500;
    await app.open({ waitUntil: 'commit' });
    await app.output.fill('头发');
    await expect(app.input).toHaveValue('頭髮');
    await app.input.fill('後面');
    await expect(app.output).toHaveValue('后面');
});

test('轉換結果超過字數上限時，編輯它不會遺失文字', async ({ app, page }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.setText('软件视频代码'.repeat(1600), app.output); // 9,600 字，「代码 → 程式碼」會變長
    await expect(app.inputCount).toHaveText('11,200 字');
    await app.input.focus();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.press('Backspace');
    await expect(app.inputCount).toHaveText('11,199 字');
});

test('大量表意文字描述符不會讓頁面卡死', async ({ app }) => {
    await app.open();
    await app.setText('⿰'.repeat(5000), app.output);
    await expect(app.inputCount).toHaveText('5,000 字');
});

test('舊版保存的資料視為繁轉簡', async ({ app }) => {
    await app.openWithStorage({ [SAVED_KEY]: JSON.stringify({ input: '後面', output: '后面', timestamp: Date.now() }) });
    await expect(app.input).toHaveValue('後面');
    await expect(app.panels).toHaveAttribute('data-source', 'tw');
});
