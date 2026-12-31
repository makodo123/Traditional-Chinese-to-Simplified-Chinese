const { test, expect } = require('./helpers');

test('預設不轉換標點；開啟後兩個方向都適用，並記住設定', async ({ app, page }) => {
    await app.open();
    await app.input.fill('他說：「這叫『引號』」');
    await expect(app.output).toHaveValue('他说：「这叫『引号』」');
    await app.punctLabel.click();
    await expect(app.output).toHaveValue('他说：“这叫‘引号’”');
    await page.reload();
    await expect(app.output).toHaveValue('他说：“这叫‘引号’”');
    await app.output.fill('她说：“真的‘很好’”');
    await expect(app.input).toHaveValue('她說：「真的『很好』」');
    await app.punctLabel.click();
    await expect(app.input).toHaveValue('她說：“真的‘很好’”');
});

test('簡轉繁：英文裡的撇號與引號維持原樣', async ({ app }) => {
    await app.open();
    await app.punctLabel.click();
    for (const [input, expected] of [
        ['I don’t know. It’s ‘fine’.', 'I don’t know. It’s ‘fine’.'],
        ['He said “hello world”.', 'He said “hello world”.'],
        ['他说“hello world”', '他說「hello world」'],
        ['我don’t懂‘这个’词', '我don’t懂『這個』詞'],
        ['“第一段\n“第二段”', '「第一段\n「第二段」'], // 引文跨段時，前一段沒有下引號
        ['5’10”', '5’10”'],
    ]) {
        await app.output.fill(input);
        await expect(app.input).toHaveValue(expected);
    }
});

test('與用詞轉換、自訂詞彙同時使用', async ({ app }) => {
    await app.openWithStorage({
        ttos_phrase_mode: '1',
        ttos_punct_mode: '1',
        ttos_custom_words: JSON.stringify([{ from: 'tw', source: '「甲」', target: '「甲」' }]),
    });
    await app.input.fill('「軟體」與「甲」');
    await expect(app.output).toHaveValue('“软件”与「甲」'); // 自訂詞彙優先，照設定保留
});
