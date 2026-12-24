const { test, expect } = require('./helpers');

// 轉換品質的回歸測試：升級 OpenCC 前後都應通過。
// 若新版字典改變了某個結果，請先判斷新結果是否更好，再更新這裡的預期值。
const COMMON = {
    '頭髮與發展': '头发与发展',
    '皇后在後面': '皇后在后面',
    '乾隆年間、乾淨、樹幹': '乾隆年间、干净、树干',
    '著作與看著': '著作与看着',
    '瞭解、瞭望': '了解、瞭望',
    // 舊版 1.0.5 會轉成 擡头、沈重、拚命、店舖
    '抬頭、抬起、抬高': '抬头、抬起、抬高',
    '沈重的心情': '沉重的心情',
    '拚命工作': '拼命工作',
    '店舖': '店铺',
    '⿰木頭、⿱艸後': '⿰木頭、⿱艸後', // 有效的描述序列維持原樣
    '頭⿰': '头⿰',
};

const GLYPH_ONLY = {
    ...COMMON,
    '軟體、網路、資訊': '软体、网路、资讯',
};

const WITH_PHRASES = {
    ...COMMON,
    '軟體、網路、資訊、滑鼠': '软件、网络、信息、鼠标',
    // 舊版 1.0.5 會轉成 接口、缺省、软件动物、方程序
    '介面的預設選項': '界面的预设选项',
    '預設值': '默认值',
    '軟體動物': '软体动物',
    '解方程式': '解方程式',
    '憂鬱症': '抑郁症',
    // script.js 排除的條目：未排除時會變成 进程、可执行文件案
    '日本五天四夜旅遊行程': '日本五天四夜旅游行程',
    '行程表已經寄出': '行程表已经寄出',
    '我寫了一行程式碼': '我写了一行代码',
    '平行程式設計': '平行编程',
    '在電腦上執行檔案操作': '在电脑上运行文件操作',
};

for (const [mode, cases] of [['只轉字形', GLYPH_ONLY], ['兩岸用詞轉換', WITH_PHRASES]]) {
    test(`轉換結果：${mode}`, async ({ app }) => {
        await app.open();
        if (cases === WITH_PHRASES) await app.phraseLabel.click();
        for (const [input, expected] of Object.entries(cases)) {
            await app.input.fill(input);
            await expect.soft(app.output).toHaveText(expected, { timeout: 2000 });
        }
    });
}
