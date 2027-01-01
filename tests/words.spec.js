const { test, expect, savedEntry } = require('./helpers');

const CUSTOM_KEY = 'ttos_custom_words';
const rule = (from, source, target) => ({ from, source, target });
const withRules = (...rules) => ({ [CUSTOM_KEY]: JSON.stringify(rules) });

test('列出換掉的用詞與次數，次數多的在前', async ({ app }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.input.fill('軟體和網路，軟體，頭髮');
    await expect(app.wordsCount).toHaveText('2');
    await app.wordsBtn.click();
    await expect(app.usedWords).toHaveCount(2);
    await expect(app.usedWords.nth(0)).toContainText('軟體→软件×2');
    await expect(app.usedWords.nth(1)).toContainText('網路→网络');
});

test('只有字形不同的詞不列入清單', async ({ app }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.input.fill('血液循環的軟體'); // 「循環 → 循环」在字典中有條目，但只是字形不同
    await expect(app.wordsCount).toHaveText('1');
    await app.wordsBtn.click();
    await expect(app.usedWords).toContainText(['軟體→软件']);
});

test('沒有用詞可列時說明原因', async ({ app, page }) => {
    await app.open();
    await app.wordsBtn.click();
    await expect(app.dialog).toContainText('輸入文字後');
    await page.keyboard.press('Escape');
    await app.input.fill('軟體');
    await expect(app.output).toHaveValue('软体');
    await expect(app.wordsCount).toBeHidden();
    await app.wordsBtn.click();
    await expect(app.dialog).toContainText('目前只轉換字形');
});

test('「不轉換」只轉字形，並可刪除設定恢復', async ({ app }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.output.fill('按照程序办理，软件');
    await expect(app.input).toHaveValue('按照程式辦理，軟體');
    await app.wordsBtn.click();
    await app.usedWords.filter({ hasText: '程序' }).getByRole('button', { name: /^不轉換/ }).click();
    await expect(app.input).toHaveValue('按照程序辦理，軟體');
    await expect(app.usedWords.filter({ hasText: '程序' })).toContainText('自訂');
    await app.customWords.getByRole('button', { name: /^刪除/ }).click();
    await expect(app.input).toHaveValue('按照程式辦理，軟體');
    await expect(app.customWords).toHaveCount(0);
});

test('「修改」帶入表單，儲存後立即套用', async ({ app, page }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.output.fill('打开视频');
    await expect(app.input).toHaveValue('開啟影片');
    await app.wordsBtn.click();
    await app.usedWords.filter({ hasText: '视频' }).getByRole('button', { name: /^修改/ }).click();
    await expect(page.getByLabel('原文')).toHaveValue('视频');
    await expect(page.getByLabel('方向')).toHaveValue('cn');
    await page.getByLabel('轉成').fill('視訊');
    await page.keyboard.press('Enter');
    await expect(app.input).toHaveValue('開啟視訊');
});

test('自訂詞彙：最長的優先，只影響設定的方向，只轉字形時也適用', async ({ app }) => {
    await app.openWithStorage(withRules(
        rule('cn', '台湾', '台灣'),
        rule('cn', '程序', '程式'),
        rule('cn', '法律程序', '法律程序'),
        rule('tw', '王小明', '王晓明'),
    ));
    await app.output.fill('台湾的法律程序与程序，王小明');
    await expect(app.input).toHaveValue('台灣的法律程序與程式，王小明');
    await app.input.fill('王小明與程式');
    await expect(app.output).toHaveValue('王晓明与程式');
});

test('重新開啟後仍保留，按「清除」不會刪除', async ({ app, page }) => {
    await app.open();
    await app.wordsBtn.click();
    await app.addWord('臺北', '台北市');
    await expect(app.customWords).toHaveCount(1);
    await page.keyboard.press('Escape');
    await app.input.fill('臺北');
    await expect(app.output).toHaveValue('台北市');
    await app.clearBtn.click();
    await page.reload();
    await app.input.fill('臺北');
    await expect(app.output).toHaveValue('台北市');
});

test('同一個詞重複設定時更新，並檢查空白', async ({ app }) => {
    await app.open();
    await app.wordsBtn.click();
    await app.addWord('甲', '乙');
    await app.addWord('甲', '丙');
    await expect(app.customWords).toHaveCount(1);
    await expect(app.customWords).toContainText('甲→丙');
    await app.addWord('  ', '丁');
    await expect(app.dialog.getByRole('status')).toHaveText('請輸入原文與要轉成的文字。');
    await expect(app.customWords).toHaveCount(1);
});

test('刪除全部需要確認', async ({ app, page }) => {
    await app.openWithStorage(withRules(rule('tw', '甲', '乙'), rule('cn', '丙', '丁')));
    await app.wordsBtn.click();
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: '刪除全部' }).click();
    await expect(app.customWords).toHaveCount(2);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '刪除全部' }).click();
    await expect(app.customWords).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), CUSTOM_KEY)).toBeNull();
});

test('內容只當作文字顯示，損毀的設定會忽略', async ({ app }) => {
    await app.openWithStorage({
        [CUSTOM_KEY]: JSON.stringify([
            null, 'x', { from: 'xx', source: 'a', target: 'b' }, { from: 'tw', source: '', target: 'b' },
            { from: 'tw', source: 1, target: 2 }, rule('tw', '<img src=x onerror="throw 1">', '<b>x</b>'),
        ]),
    });
    await app.input.fill('<img src=x onerror="throw 1">後');
    await expect(app.output).toHaveValue('<b>x</b>后');
    await app.wordsBtn.click();
    await expect(app.customWords).toHaveCount(1);
    await expect(app.customWords).toContainText('<b>x</b>');
    await expect(app.dialog.locator('img, b')).toHaveCount(0);
});

for (const value of ['{', 'null', '{"a":1}']) {
    test(`無法解析的設定不影響使用：${value}`, async ({ app }) => {
        await app.openWithStorage({ [CUSTOM_KEY]: value });
        await app.input.fill('後面');
        await expect(app.output).toHaveValue('后面');
    });
}

test('視窗開啟時，頁面的快捷鍵不作用；可用 Esc 或點背景關閉', async ({ app, page }) => {
    await app.open();
    await app.input.fill('內容');
    await app.wordsBtn.click();
    await page.keyboard.press('Control+k');
    await expect(app.input).toHaveValue('內容');
    await page.keyboard.press('Escape');
    await expect(app.dialog).toBeHidden();
    await expect(app.input).toHaveValue('內容');
    await app.wordsBtn.click();
    await page.mouse.click(5, 5);
    await expect(app.dialog).toBeHidden();
});

test('只還原上次結果、尚未重新轉換時，說明如何列出', async ({ app }) => {
    app.engine = 'fail';
    await app.openWithStorage({ ttos_phrase_mode: '1', ...savedEntry('軟體', '软件') });
    await app.wordsBtn.click();
    await expect(app.dialog).toContainText('按一次中間的轉換按鈕');
});

test('記錄用詞的轉換，結果與 OpenCC 官方轉換相同', async ({ app, page }) => {
    await app.open();
    await app.input.fill('後');
    await expect(app.output).toHaveValue('后');
    // 官方轉換沒有排除條目，因此使用不含這些條目的文字
    const text = '這個軟體的介面與預設值，頭髮乾淨。資料庫伺服器，憂鬱症與白血球；皇后在後面，A型肝炎 PN接面。\n𠮷😀';
    await app.phraseLabel.click();
    await app.input.fill(text);
    const official = await page.evaluate((t) => window.OpenCC.Converter({ from: 'twp', to: 'cn' })(t), text);
    await expect(app.output).toHaveValue(official);
});

test('多個分頁各自新增時，不會互相覆蓋', async ({ app, page, context }) => {
    await app.open();
    const other = await context.newPage();
    await other.route(/jsdelivr/, (r) => r.abort());
    await other.goto('/');
    await app.wordsBtn.click();
    await app.addWord('甲', '乙');
    await other.locator('#wordsBtn').click();
    await expect(other.locator('#customList li')).toHaveCount(1);
    await other.getByLabel('原文').fill('丙');
    await other.getByLabel('轉成').fill('丁');
    await other.getByRole('button', { name: '儲存' }).click();
    await expect(app.customWords).toHaveCount(2); // 開啟中的視窗也會更新
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).map((r) => r.source), CUSTOM_KEY);
    expect(saved.sort()).toEqual(['丙', '甲']);
});

test('關閉並清除後，頁面中不留下用詞', async ({ app, page }) => {
    await app.open();
    await app.phraseLabel.click();
    await app.input.fill('軟體');
    await expect(app.wordsCount).toHaveText('1');
    await app.wordsBtn.click();
    await app.usedWords.getByRole('button', { name: /^修改/ }).click();
    await page.keyboard.press('Escape');
    await app.clearBtn.click();
    expect(await app.dialog.evaluate((el) => el.textContent)).not.toContain('軟體');
    await app.wordsBtn.click();
    await expect(page.getByLabel('原文')).toHaveValue('');
    await expect(page.getByLabel('轉成')).toHaveValue('');
});

test('被嵌入時，不顯示也不更動保存的自訂詞彙', async ({ app, page }) => {
    await app.openWithStorage(withRules(rule('tw', '機密客戶', '甲')));
    await page.goto('/style.css');
    await page.evaluate(() => {
        const frame = document.createElement('iframe');
        frame.src = '/';
        frame.style.cssText = 'width: 900px; height: 700px';
        document.documentElement.append(frame);
    });
    const frame = page.frameLocator('iframe');
    await frame.locator('#wordsBtn').click();
    await expect(frame.locator('#customList li')).toHaveCount(0);
    await frame.getByLabel('原文').fill('子');
    await frame.getByLabel('轉成').fill('丑');
    await frame.getByRole('button', { name: '儲存' }).click();
    await expect(frame.locator('#customList li')).toHaveCount(1); // 在該頁面內仍可使用
    expect(await page.evaluate((k) => localStorage.getItem(k), CUSTOM_KEY)).toContain('機密客戶');
    expect(await page.evaluate((k) => localStorage.getItem(k), CUSTOM_KEY)).not.toContain('丑');
});
