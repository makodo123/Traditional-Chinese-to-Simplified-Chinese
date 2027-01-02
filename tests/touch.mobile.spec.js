const { test, expect } = require('./helpers');

test('清除後可點「復原」，且不會彈出鍵盤', async ({ app }) => {
    await app.open();
    await app.input.fill('後面');
    await app.clearBtn.tap();
    await expect(app.input).toHaveValue('');
    await expect(app.input).not.toBeFocused();
    await app.undoBtn.tap();
    await expect(app.input).toHaveValue('後面');
    await expect(app.output).toHaveValue('后面');
});

test('長文時頁面高度受控，輸入區會長高', async ({ app, page }) => {
    await app.open();
    await app.setText('後面的內容'.repeat(2000));
    await expect(app.outputCount).toHaveText('10,000 字');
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

test('輸入、結果、複製與用詞開關，不必捲動就看得到', async ({ app }) => {
    await app.open();
    await app.input.fill('頭髮很長，後面的軟體網路。');
    await expect(app.output).toHaveValue('头发很长，后面的软体网路。');
    for (const part of [app.input, app.copyBtn, app.output, app.phraseLabel, app.wordsBtn, app.punctLabel]) {
        await expect(part).toBeInViewport({ ratio: 1 });
    }
});

test('橫放時，面板完整放進一個畫面', async ({ app, page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await app.open();
    await expect(page.locator('.panels')).toBeInViewport({ ratio: 1 });
});

test('按鈕的觸控範圍至少 44px', async ({ app }) => {
    await app.open();
    await app.input.fill('後面');
    for (const button of [app.clearBtn, app.copyBtn]) {
        const box = await button.boundingBox();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
});

test('用詞清單在手機上完整顯示，按鈕夠大', async ({ app, page }) => {
    await app.open();
    await app.phraseLabel.tap();
    await app.input.fill('軟體、網路、資訊、滑鼠、影片、介面、程式、檔案、資料夾、伺服器');
    await expect(app.wordsCount).toHaveText('10');
    await app.wordsBtn.tap();
    const { width, height } = page.viewportSize();
    const box = await app.dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await app.dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    const action = await app.usedWords.first().getByRole('button').first().boundingBox();
    expect(action.height).toBeGreaterThanOrEqual(44);
});

test('兩側的「貼上」都點得到，不會被中間的按鈕蓋住', async ({ app, page }) => {
    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 664 });
        for (const [button, clipboard, tw, cn] of [
            [app.pasteTwBtn, '後面', '後面', '后面'],
            [app.pasteCnBtn, '头发', '頭髮', '头发'],
        ]) {
            await app.open();
            if (await app.clearBtn.isVisible()) await app.clearBtn.tap();
            await app.setClipboard(clipboard);
            // 點按鈕左緣：最容易被中間的轉換按鈕蓋住的位置
            await button.tap({ position: { x: 4, y: 6 } });
            await expect(app.input).toHaveValue(tw);
            await expect(app.output).toHaveValue(cn);
        }
    }
});

test('提示文字較長時，「復原」按鈕不會壓到文字', async ({ app, page }) => {
    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 664 });
        await app.open();
        await app.input.fill('後面');
        await expect(app.output).toHaveValue('后面');
        await app.output.fill('头发');
        await expect(app.undoBtn).toBeVisible();
        const overlap = await app.toast.evaluate((toast) => {
            const range = document.createRange();
            range.selectNodeContents(toast.firstChild);
            const button = toast.querySelector('button').getBoundingClientRect();
            return [...range.getClientRects()].some((line) => line.right > button.left + 1);
        });
        expect(overlap, `${width}px`).toBe(false);
        await app.undoBtn.tap();
        await app.clearBtn.tap();
    }
});

test('長文改用固定高度時，版面不跳動', async ({ app, page }) => {
    await app.open();
    const heights = async (length) => {
        await app.setText('後面的內容'.repeat(length / 5));
        await expect(app.outputCount).toHaveText(`${length.toLocaleString('en-US')} 字`);
        return page.evaluate(() => ['inputText', 'outputText'].map((id) => document.getElementById(id).offsetHeight));
    };
    const before = await heights(1500);
    const after = await heights(1505);
    for (const i of [0, 1]) expect(Math.abs(after[i] - before[i])).toBeLessThanOrEqual(1);
});
