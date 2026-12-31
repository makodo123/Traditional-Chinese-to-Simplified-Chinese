/* ========================================
   繁簡轉換器 — 標點轉換（引號）
   台灣使用「」『』，大陸使用 “”‘’，其餘標點兩岸相同
   ======================================== */

(function () {
    'use strict';

    const TO_CN = { '「': '“', '」': '”', '『': '‘', '』': '’' };
    const TO_TW = { '“': '「', '”': '」', '‘': '『', '’': '』' };

    // 中日文字、注音與全形標點（含擴充漢字的前半代理）
    const isCjk = (char) => /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\uD840-\uD88F]/.test(char || '');
    const isLatin = (char) => /[A-Za-z0-9\u00C0-\u024F]/.test(char || '');

    // “”‘’ 也用在英文裡（don’t、“hello”），只有用在中文時才轉換
    function toTaiwan(text) {
        const chars = text.split(''); // 逐一對應，長度不變
        const cjkBefore = [0]; // 前 i 個字元中有幾個中文字，用來快速判斷引號內有沒有中文
        chars.forEach((char, i) => { cjkBefore.push(cjkBefore[i] + (isCjk(char) ? 1 : 0)); });
        const nextToCjk = (i) => isCjk(text[i - 1]) || isCjk(text[i + 1]);
        const replace = (i) => { chars[i] = TO_TW[text[i]]; };

        // 依引號種類各自配對；不跨段落
        let open = { '”': [], '’': [] };
        const endParagraph = () => {
            // 沒有配對的雙引號（例如引文跨段）看相鄰的字；單引號可能是撇號，不處理
            open['”'].filter(nextToCjk).forEach(replace);
            open = { '”': [], '’': [] };
        };

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (char === '\n') {
                endParagraph();
            } else if (char === '“') {
                open['”'].push(i);
            } else if (char === '‘') {
                open['’'].push(i);
            } else if (char === '”' || char === '’') {
                if (char === '’' && isLatin(text[i - 1]) && isLatin(text[i + 1])) continue; // don’t
                const start = open[char].pop();
                if (start === undefined) {
                    if (char === '”' && nextToCjk(i)) replace(i);
                } else if (cjkBefore[i] > cjkBefore[start + 1] || isCjk(text[start - 1]) || isCjk(text[i + 1])) {
                    replace(start);
                    replace(i);
                }
            }
        }
        endParagraph();
        return chars.join('');
    }

    // from：原文的語言（'tw' | 'cn'）。結果與原文長度相同、位置一一對應
    function convertPunctuation(from, text) {
        return from === 'tw' ? text.replace(/[「」『』]/g, (char) => TO_CN[char]) : toTaiwan(text);
    }

    window.TtoSPunctuation = { convert: convertPunctuation };
})();
