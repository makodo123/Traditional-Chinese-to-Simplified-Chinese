const { test, expect, savedEntry } = require('./helpers');

test('引擎載入較慢時先提示，就緒後自動轉換', async ({ app }) => {
    app.engineDelay = 1000;
    await app.open({ waitUntil: 'commit' });
    await app.input.fill('後面');
    await expect(app.output).toHaveAttribute('placeholder', '⏳ 載入轉換引擎中...');
    await expect(app.output).toHaveValue('后面');
});

test('引擎載入失敗時保存原文，恢復後自動轉換', async ({ app, page }) => {
    app.engine = 'fail';
    await app.open();
    await app.input.fill('重要後面');
    await expect(app.output).toHaveAttribute('placeholder', /轉換引擎載入失敗/);
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('⚠️ 沒有可複製的內容');
    app.engine = 'ok';
    await page.reload();
    await expect(app.input).toHaveValue('重要後面');
    await expect(app.output).toHaveValue('重要后面');
});

test('引擎載入失敗時，已還原的結果仍可使用', async ({ app }) => {
    app.engine = 'fail';
    await app.openWithStorage(savedEntry('軟體', '软体'));
    await expect(app.toast).toContainText('轉換引擎載入失敗');
    await expect(app.output).toHaveValue('软体');
    await app.copyBtn.click();
    await expect.poll(() => app.copied()).toEqual(['软体']);
});

test('引擎檔案遭竄改時拒絕執行', async ({ app, page }) => {
    app.engine = 'tampered';
    await app.open();
    await app.input.fill('後面');
    await expect(app.output).toHaveAttribute('placeholder', /轉換引擎載入失敗/);
    expect(await page.evaluate(() => typeof window.OpenCC)).toBe('undefined');
});

test('大量表意文字描述符不會讓頁面卡死', async ({ app }) => {
    // OpenCC 1.4 對這類輸入的運算量呈指數成長；先前保存的內容也必須能正常開啟
    await app.openWithStorage(savedEntry(`頭${'⿰'.repeat(5000)}${'⿲⿱'.repeat(1000)}`, ''));
    await expect(app.outputCount).toHaveText('7,001 字');
    await expect(app.output).toHaveValue(/^头⿰/);
    await app.phraseLabel.click();
    await expect(app.output).toHaveValue(/^头⿰/);
    await app.input.fill('後面');
    await expect(app.output).toHaveValue('后面');
});

test('轉換出錯時，不留下可被複製的舊結果', async ({ app, page }) => {
    await app.open();
    await app.input.fill('後面');
    await expect(app.output).toHaveValue('后面');
    await page.evaluate(() => {
        const create = window.OpenCC.Converter;
        window.OpenCC.Converter = (options) => {
            const convert = create(options);
            return (s) => {
                if (s.includes('爆')) throw new Error('boom');
                return convert(s);
            };
        };
    });
    await app.phraseLabel.click(); // 重新建立轉換器
    await app.input.fill('爆');
    await expect(app.output).toHaveAttribute('placeholder', '❌ 轉換失敗，請重試');
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('⚠️ 沒有可複製的內容');
});

test('剪貼簿 API 被拒時改用後備方案，全部失敗則提示', async ({ app, page }) => {
    await app.open();
    await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
        document.execCommand = (command) => {
            window.__copied.push([command, document.activeElement.value]);
            return window.__execResult;
        };
        window.__execResult = true;
    });
    await app.input.fill('後面');
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('✅ 已複製到剪貼簿');
    expect(await app.copied()).toEqual([['copy', '后面']]);
    await page.evaluate(() => { window.__execResult = false; });
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('❌ 複製失敗，請手動選取複製');
});
