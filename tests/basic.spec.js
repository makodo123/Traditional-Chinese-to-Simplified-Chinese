const { test, expect, PLACEHOLDER } = require('./helpers');

test.beforeEach(({ app }) => app.open());

test('即時轉換，保留換行與空白，並更新字數', async ({ app }) => {
    await app.input.fill('頭髮\n\n  後面的軟體');
    await expect.poll(() => app.output.textContent()).toBe('头发\n\n  后面的软体');
    await expect(app.inputCount).toHaveText('11 字');
    await expect(app.outputCount).toHaveText('11 字');
});

test('README 對照表的用詞', async ({ app }) => {
    await app.input.fill('軟體 網路 資訊 滑鼠 影片');
    await expect(app.output).toHaveText('软体 网路 资讯 滑鼠 影片');
    await app.phraseLabel.click();
    await expect(app.output).toHaveText('软件 网络 信息 鼠标 视频');
});

test('用詞開關可用鍵盤操作，並記住選擇', async ({ app, page }) => {
    await app.phraseLabel.click();
    await page.reload();
    await expect(app.phraseSwitch).toBeChecked();
    await app.input.fill('軟體');
    await expect(app.output).toHaveText('软件');
    await app.phraseSwitch.focus();
    await page.keyboard.press('Space');
    await expect(app.output).toHaveText('软体');
});

test('轉換按鈕會寫入歷史，重複轉換不重複記錄', async ({ app }) => {
    await app.input.fill('後面');
    await app.convertBtn.click();
    await app.convertBtn.click();
    expect(await app.history()).toEqual([['後面', '后面']]);
});

test('沒有內容時，轉換與複製會提示', async ({ app }) => {
    await app.convertBtn.click();
    await expect(app.toast).toHaveText('⚠️ 請先輸入要轉換的文字');
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('⚠️ 沒有可複製的內容');
});

test('複製結果，按鈕狀態稍後還原', async ({ app, page }) => {
    await app.input.fill('後面\n第二行');
    await app.copyBtn.click();
    await expect(app.toast).toHaveText('✅ 已複製到剪貼簿');
    expect(await app.copied()).toEqual(['后面\n第二行']);
    await expect(page.locator('.copy-label')).toHaveText('已複製');
    await expect(page.locator('.copy-label')).toHaveText('複製');
});

test('輸入後立刻複製，不會拿到舊結果', async ({ app, page }) => {
    await app.input.fill('後面');
    await expect(app.output).toHaveText('后面');
    await page.evaluate(() => {
        const input = document.getElementById('inputText');
        input.value = '頭髮';
        input.dispatchEvent(new Event('input'));
        document.getElementById('copyBtn').click();
    });
    await expect.poll(() => app.copied()).toEqual(['头发']);
});

test('等待剪貼簿期間修改內容，歷史的原文與結果仍成對', async ({ app, page }) => {
    await page.evaluate(() => {
        navigator.clipboard.writeText = () => new Promise((r) => { window.__finishCopy = r; });
    });
    await app.input.fill('後面');
    await app.copyBtn.click();
    await app.input.fill('別的');
    await page.evaluate(() => window.__finishCopy());
    await expect.poll(() => app.history()).toEqual([['後面', '后面']]);
});

test('清除後可用按鈕復原', async ({ app }) => {
    await app.input.fill('後面');
    await app.clearBtn.click();
    await expect(app.input).toHaveValue('');
    await expect(app.output).toHaveText(PLACEHOLDER);
    await app.undoBtn.click();
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveText('后面');
});

test('清除後重新輸入，不能再用復原蓋掉新內容', async ({ app, page }) => {
    await app.input.fill('後面');
    await app.clearBtn.click();
    await page.keyboard.type('新');
    await expect(app.toast).not.toHaveClass(/show/);
    await page.keyboard.press('Control+z');
    await expect(app.input).not.toHaveValue('後面');
});

test('輸入的 HTML 只當作文字', async ({ app }) => {
    await app.input.fill('<img src=x onerror="throw 1"><b>後</b>');
    await expect(app.output).toHaveText('<img src=x onerror="throw 1"><b>后</b>');
    await expect(app.output.locator('*')).toHaveCount(0);
});

test('大量重複操作後狀態仍正確', async ({ app, page }) => {
    await page.evaluate(async () => {
        const $ = (id) => document.getElementById(id);
        for (let i = 0; i < 600; i++) {
            $('inputText').value = '後面'.repeat((i % 300) + 1);
            $('inputText').dispatchEvent(new Event('input'));
            if (i % 2) $('convertBtn').click();
            if (i % 3 === 0) $('copyBtn').click();
            if (i % 5 === 0) $('clearBtn').click();
            if (i % 7 === 0) $('phraseToggle').click();
            if (i % 50 === 0) await new Promise((r) => setTimeout(r));
        }
    });
    await app.input.fill('頭髮');
    await expect(app.output).toHaveText('头发');
});

test('歷史最多保留 10 筆，新的在前', async ({ app }) => {
    for (let i = 1; i <= 12; i++) {
        await app.input.fill(`第${i}筆`);
        await app.convertBtn.click();
    }
    const history = await app.history();
    expect(history).toHaveLength(10);
    expect(history[0][0]).toBe('第12筆');
    expect(history[9][0]).toBe('第3筆');
});
