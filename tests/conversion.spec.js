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

const REVERSE_GLYPH_ONLY = {
    '头发与发展': '頭髮與發展',
    '皇后在后面': '皇后在後面',
    '干净的树干、干部': '乾淨的樹幹、幹部',
    '一只猫、只有': '一隻貓、只有',
    '面包表面': '麵包表面',
    '软件、网络、视频': '軟件、網絡、視頻',
};

const REVERSE_WITH_PHRASES = {
    '头发与发展': '頭髮與發展',
    '软件、网络、信息、鼠标、视频': '軟體、網路、資訊、滑鼠、影片',
    '打开文件夹': '開啟資料夾',
    '我写了一行代码': '我寫了一行程式碼',
    '面向对象编程': '物件導向程式設計',
    '方便面': '泡麵',
    '资料汇集成册': '資料彙集成冊', // 斷詞：不可誤配「集成 → 整合」
    // script.js 排除的條目：未排除時會變成 結婚物件、支援你、血液迴圈…
    '结婚对象': '結婚對象',
    '历史进程': '歷史進程',
    '我支持你': '我支持你',
    '列车正常运行': '列車正常運行',
    '血液循环': '血液循環',
    '三角函数': '三角函數',
    '餐厅菜单': '餐廳菜單',
    '售票窗口': '售票窗口',
    '好消息': '好消息',
    '医疗设备': '醫療設備',
    '保存文物': '保存文物',
    '刷新纪录': '刷新紀錄',
};

for (const [mode, cases] of [['只轉字形', REVERSE_GLYPH_ONLY], ['兩岸用詞轉換', REVERSE_WITH_PHRASES]]) {
    test(`簡轉繁：${mode}`, async ({ app }) => {
        await app.open();
        if (cases === REVERSE_WITH_PHRASES) await app.phraseLabel.click();
        for (const [input, expected] of Object.entries(cases)) {
            await app.output.fill(input);
            await expect.soft(app.input).toHaveValue(expected, { timeout: 5000 });
        }
    });
}

for (const [mode, cases] of [['只轉字形', GLYPH_ONLY], ['兩岸用詞轉換', WITH_PHRASES]]) {
    test(`繁轉簡：${mode}`, async ({ app }) => {
        await app.open();
        if (cases === WITH_PHRASES) await app.phraseLabel.click();
        for (const [input, expected] of Object.entries(cases)) {
            await app.input.fill(input);
            await expect.soft(app.output).toHaveValue(expected, { timeout: 2000 });
        }
    });
}
