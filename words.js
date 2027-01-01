/* ========================================
   繁簡轉換器 — 用詞清單與自訂詞彙
   ======================================== */

(function () {
    'use strict';

    // ── 轉換並記錄換掉了哪些用詞 ────────────────
    // OpenCC 只回傳結果，不告訴我們換了哪些詞。這裡使用它的字典與比對方式（Trie），
    // 依相同的步驟轉換，並一路記住每一小段來自原文的哪裡。
    // 結果必須與官方的 Converter 相同，由 tests/words.spec.js 驗證。
    //
    // config：OpenCC 的轉換設定；phraseStage：兩岸用詞字典在第幾個步驟（該步驟的第一份字典）
    function createTracer(Trie, config, phraseStage) {
        const createTrie = (dicts) => {
            const trie = new Trie();
            trie.loadDictGroup(dicts);
            return trie;
        };
        const normalizers = config.normalizationChain.map(createTrie);
        const segmentation = createTrie(config.segmentation);
        const stages = config.conversionChain.map(createTrie);
        const phrases = new Map(config.conversionChain[phraseStage][0].split('|').map((e) => e.split(' ')));

        // piece：{ source: 原文, text: 目前的文字, isPhrase: 是否為兩岸用詞 }
        function convertPieces(trie, pieces, hasPhrases) {
            const text = pieces.map((p) => p.text).join('');
            const units = [];
            for (let i = 0; i < text.length;) {
                const match = trie.matchPrefix(text, i);
                if (match) {
                    const word = text.slice(i, match.end);
                    // 字典中「循環 循環」這類條目是為了避免誤配，並沒有換成別的用詞
                    const isPhrase = hasPhrases && word !== match.value && phrases.get(word) === match.value;
                    units.push({ length: match.end - i, text: match.value, isPhrase });
                    i = match.end;
                } else {
                    const char = String.fromCodePoint(text.codePointAt(i));
                    units.push({ length: char.length, text: char, isPhrase: false });
                    i += char.length;
                }
            }

            // 一次比對可能橫跨好幾小段，反之亦然：合併到兩邊的邊界對齊為止
            const result = [];
            let p = 0;
            let u = 0;
            while (p < pieces.length) {
                const merged = { source: '', text: '', isPhrase: false };
                let ahead = 0; // 已納入的 piece 長度減去已納入的 unit 長度
                do {
                    if (ahead <= 0) {
                        const piece = pieces[p++];
                        merged.source += piece.source;
                        merged.isPhrase = merged.isPhrase || piece.isPhrase;
                        ahead += piece.text.length;
                    } else {
                        const unit = units[u++];
                        merged.text += unit.text;
                        merged.isPhrase = merged.isPhrase || unit.isPhrase;
                        ahead -= unit.length;
                    }
                } while (ahead !== 0);
                result.push(merged);
            }
            return result;
        }

        return function trace(input) {
            const normalized = normalizers.reduce((text, trie) => trie.convert(text), input);
            let text = '';
            const replaced = [];
            for (const segment of segmentation.segment(normalized)) {
                let pieces = Array.from(segment, (char) => ({ source: char, text: char, isPhrase: false }));
                stages.forEach((trie, i) => { pieces = convertPieces(trie, pieces, i === phraseStage); });
                for (const piece of pieces) {
                    text += piece.text;
                    if (piece.isPhrase) replaced.push({ source: piece.source, target: piece.text });
                }
            }
            return { text, replaced };
        };
    }

    // ── 自訂詞彙 ─────────────────────────────
    // 規則：{ from: 原文的語言 'tw' | 'cn', source: 原文, target: 要轉成的文字 }
    // 保存在瀏覽器中，直到使用者刪除；按「清除」不會刪除，因為這是設定而不是轉換內容
    const STORAGE_KEY = 'ttos_custom_words';
    const MAX_RULES = 200;
    const MAX_LENGTH = 50;

    // 被其他網站以 iframe 嵌入時，不使用、不顯示也不更動個人設定；新增的詞彙只在該頁面有效
    const isEmbedded = window.self !== window.top;

    // 無法讀取或內容損毀時會丟出例外
    function readRules() {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const isWord = (s) => typeof s === 'string' && s.trim() !== '' && s.length <= MAX_LENGTH;
        return saved
            .filter((r) => r && (r.from === 'tw' || r.from === 'cn') && isWord(r.source) && isWord(r.target))
            .map(({ from, source, target }) => ({ from, source, target }))
            .slice(0, MAX_RULES);
    }

    function saveRules(rules) {
        if (isEmbedded) return;
        try {
            if (rules.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
            else localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.warn('Custom words save failed:', e);
        }
    }

    // 先套用自訂詞彙（同一位置以最長的優先），其餘文字才交給 convert(文字, 起始位置) 轉換
    function applyRules(rules, input, convert) {
        const byFirstChar = new Map();
        for (const rule of [...rules].sort((a, b) => b.source.length - a.source.length)) {
            const key = rule.source[0];
            if (!byFirstChar.has(key)) byFirstChar.set(key, []);
            byFirstChar.get(key).push(rule);
        }

        let text = '';
        const replaced = [];
        const convertRest = (from, to) => {
            if (from === to) return;
            const result = convert(input.slice(from, to), from);
            text += result.text;
            replaced.push(...result.replaced);
        };

        let start = 0;
        for (let i = 0; i < input.length;) {
            const candidates = byFirstChar.get(input[i]);
            const rule = candidates && candidates.find((r) => input.startsWith(r.source, i));
            if (rule) {
                convertRest(start, i);
                text += rule.target;
                replaced.push({ source: rule.source, target: rule.target, isCustom: true });
                i += rule.source.length;
                start = i;
            } else {
                i++;
            }
        }
        convertRest(start, input.length);
        return { text, replaced };
    }

    // 合併相同的用詞並計算次數，次數多的在前
    function summarize(replaced) {
        const words = new Map();
        for (const { source, target, isCustom } of replaced) {
            const key = JSON.stringify([source, target]);
            const word = words.get(key);
            if (word) word.count++;
            else words.set(key, { source, target, isCustom: !!isCustom, count: 1 });
        }
        return [...words.values()].sort((a, b) => b.count - a.count);
    }

    // ── 介面 ────────────────────────────────
    const DIRECTION = { tw: '繁 → 簡', cn: '簡 → 繁' };
    const LANG = { tw: 'zh-Hant', cn: 'zh-Hans' };

    // options：
    //   glyphOnly(from, text)：只轉字形的結果，用於「不轉換用詞」
    //   onChange()：自訂詞彙改變，需要重新轉換
    function createWordList({ glyphOnly, onChange }) {
        const $ = (id) => document.getElementById(id);
        const dialog = $('wordsDialog');
        const openBtn = $('wordsBtn');
        const badge = $('wordsCount');
        const list = $('wordsList');
        const hint = $('wordsHint');
        const customList = $('customList');
        const clearCustomBtn = $('customClearBtn');
        const form = $('customForm');
        const fromSelect = $('customFrom');
        const sourceInput = $('customSource');
        const targetInput = $('customTarget');
        const status = $('wordsStatus');

        let rules = [];
        // 與保存的內容同步：其他分頁可能已修改，直接沿用舊的會在儲存時蓋掉對方的設定
        function syncRules() {
            if (isEmbedded) return;
            try { rules = readRules(); } catch (e) { /* 無法讀取：沿用目前的設定 */ }
        }
        syncRules();
        window.addEventListener('storage', (e) => {
            if (e.key !== STORAGE_KEY && e.key !== null) return;
            syncRules();
            render(); // 不在背景分頁重新轉換，否則會蓋掉使用中分頁保存的內容
        });

        let state = { from: 'tw', words: [], reason: 'empty' };

        function element(tag, className, text) {
            const el = document.createElement(tag);
            if (className) el.className = className;
            if (text !== undefined) el.textContent = text;
            return el;
        }

        // 「程序 → 程式」
        function pair(from, source, target) {
            const el = element('span', 'word-pair');
            const a = element('span', '', source);
            const b = element('strong', '', target);
            a.lang = LANG[from];
            b.lang = LANG[from === 'tw' ? 'cn' : 'tw'];
            el.append(a, element('span', 'word-arrow', '→'), b);
            return el;
        }

        function button(text, description, onClick) {
            const btn = element('button', 'word-action', text);
            btn.type = 'button';
            btn.append(element('span', 'visually-hidden', `：${description}`));
            btn.addEventListener('click', onClick);
            return btn;
        }

        const HINTS = {
            empty: '輸入文字後，這裡會列出被換掉的用詞。',
            glyphOnly: '目前只轉換字形。開啟「兩岸用詞轉換」後，這裡會列出被換掉的用詞。',
            pending: '按一次中間的轉換按鈕，就會列出這段文字換掉的用詞。',
            none: '這段文字沒有需要更換的用詞。'
        };

        function render() {
            const { from, words, reason } = state;
            badge.textContent = words.length;
            badge.hidden = words.length === 0;
            if (!dialog.open) return;

            hint.textContent = words.length ? '' : HINTS[reason];
            hint.hidden = words.length > 0;
            list.replaceChildren(...words.map((word) => {
                const row = element('li', 'word-row');
                const label = `${word.source} → ${word.target}`;
                row.append(pair(from, word.source, word.target));
                if (word.count > 1) row.append(element('span', 'word-count', `×${word.count}`));
                if (word.isCustom) {
                    row.append(element('span', 'word-tag', '自訂'));
                } else {
                    row.append(button('不轉換', label, () => {
                        setRule({ from, source: word.source, target: glyphOnly(from, word.source) });
                    }));
                }
                row.append(button('修改', label, () => edit({ from, ...word })));
                return row;
            }));

            customList.replaceChildren(...rules.map((rule) => {
                const row = element('li', 'word-row');
                const label = `${rule.source} → ${rule.target}`;
                row.append(
                    pair(rule.from, rule.source, rule.target),
                    element('span', 'word-tag', DIRECTION[rule.from]),
                    button('刪除', label, () => removeRule(rule))
                );
                return row;
            }));
            clearCustomBtn.hidden = rules.length < 2;
        }

        function commit(message) {
            saveRules(rules);
            status.textContent = message;
            onChange(); // 重新轉換後會呼叫 update()
            render();
        }

        function setRule(rule) {
            const index = rules.findIndex((r) => r.from === rule.from && r.source === rule.source);
            if (index === -1 && rules.length >= MAX_RULES) {
                status.textContent = `最多 ${MAX_RULES} 筆自訂詞彙，請先刪除不需要的。`;
                return false;
            }
            rules = index === -1 ? [rule, ...rules] : rules.map((r, i) => (i === index ? rule : r));
            commit(`已設定：${rule.source} → ${rule.target}`);
            dialog.focus(); // 原本的按鈕已不存在，焦點留在視窗內
            return true;
        }

        function removeRule(rule) {
            rules = rules.filter((r) => r !== rule);
            commit(`已刪除：${rule.source} → ${rule.target}`);
            dialog.focus();
        }

        function edit({ from, source, target }) {
            fromSelect.value = from;
            sourceInput.value = source;
            targetInput.value = target;
            targetInput.focus();
            targetInput.select();
        }

        openBtn.addEventListener('click', () => {
            syncRules();
            fromSelect.value = state.from;
            dialog.showModal();
            render();
        });
        $('wordsCloseBtn').addEventListener('click', () => dialog.close());
        // 關閉後不在頁面中留下文字，按「清除」時才能清得乾淨
        dialog.addEventListener('close', () => {
            list.replaceChildren();
            customList.replaceChildren();
            form.reset();
            status.textContent = '';
        });
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) dialog.close(); // 點擊視窗外側的背景
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const source = sourceInput.value.trim();
            const target = targetInput.value.trim();
            if (!source || !target) {
                status.textContent = '請輸入原文與要轉成的文字。';
                (source ? targetInput : sourceInput).focus();
                return;
            }
            if (setRule({ from: fromSelect.value, source, target })) {
                sourceInput.value = '';
                targetInput.value = '';
            }
        });

        clearCustomBtn.addEventListener('click', () => {
            if (!window.confirm(`要刪除全部 ${rules.length} 筆自訂詞彙嗎？`)) return;
            rules = [];
            commit('已刪除全部自訂詞彙。');
            dialog.focus();
        });

        return {
            // 套用自訂詞彙並轉換；convert(text, start) 回傳 { text, replaced }
            convert(from, input, convert) {
                return applyRules(rules.filter((r) => r.from === from), input, convert);
            },
            // reason：沒有用詞可列時的原因（HINTS 的鍵）
            update(from, replaced, reason) {
                state = { from, words: summarize(replaced), reason };
                render();
            }
        };
    }

    window.TtoSWords = { createTracer, createWordList };
})();
