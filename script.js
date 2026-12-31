/* ========================================
   繁簡轉換器 — Script
   ======================================== */

(function () {
    'use strict';

    // DOM elements
    const panels = document.querySelector('.panels');
    const convertBtn = document.getElementById('convertBtn');
    const clearBtn = document.getElementById('clearBtn');
    const toast = document.getElementById('toast');
    const phraseToggle = document.getElementById('phraseToggle');
    const punctToggle = document.getElementById('punctToggle');

    // 兩側都可以編輯。最後輸入的那一側是原文（source），另一側是轉換結果
    const createSide = (textId, countId, copyId, pasteId) => {
        const text = document.getElementById(textId);
        return {
            text,
            count: document.getElementById(countId),
            copyBtn: document.getElementById(copyId),
            pasteBtn: document.getElementById(pasteId),
            hint: text.placeholder, // 平常的提示文字
            allowedLength: 0,       // 轉換結果可能超過字數上限，編輯時不可因此截斷
            syncedScroll: null,
            copiedTimer: null
        };
    };
    const sides = {
        tw: createSide('inputText', 'inputCount', 'copyTwBtn', 'pasteTwBtn'),
        cn: createSide('outputText', 'outputCount', 'copyBtn', 'pasteCnBtn')
    };
    const otherSide = (side) => (side === 'tw' ? 'cn' : 'tw');
    let source = 'tw';

    const ENGINE_ERROR_TEXT = {
        tw: '❌ 轉換引擎載入失敗，請檢查網路連線（或廣告阻擋器）後重新整理頁面。',
        cn: '❌ 簡轉繁字典載入失敗，請檢查網路連線後，再按一次中間的轉換按鈕。'
    };
    const ENGINE_LOADING_TEXT = {
        tw: '⏳ 載入轉換引擎中...',
        cn: '⏳ 第一次使用簡轉繁，正在下載字典...'
    };
    const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';
    const IS_TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);

    // 加上千分位，例如 10,000
    const formatNumber = (n) => n.toLocaleString('en-US');

    // 轉換引擎，以原文的語言為鍵：
    //   tw（繁 → 簡）：開啟頁面時就載入
    //   cn（簡 → 繁）：字典較大，第一次輸入簡體時才載入
    // state：idle | loading | ready | failed
    const engines = {
        tw: { state: 'loading', lib: null },
        cn: { state: 'idle', lib: null }
    };

    // ── 兩岸用詞轉換開關（預設關閉，記住使用者的選擇）──
    const PHRASE_KEY = 'ttos_phrase_mode';
    let phraseMode = false;
    try { phraseMode = localStorage.getItem(PHRASE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
    phraseToggle.checked = phraseMode;

    // ── 標點轉換開關（預設關閉）──
    const PUNCT_KEY = 'ttos_punct_mode';
    let punctMode = false;
    try { punctMode = localStorage.getItem(PUNCT_KEY) === '1'; } catch (e) { /* storage unavailable */ }
    punctToggle.checked = punctMode;

    // OpenCC 1.4 的用詞字典中，這些條目會在日常句子裡誤配，因此排除。
    // 升級 OpenCC 時請以 tests/conversion.spec.js 確認是否仍需要
    const EXCLUDED_PHRASES = new Set([
        // 繁 → 簡
        '行程 進程',        // 旅遊行程 → 旅游进程、一行程式碼 → 一进程式码
        '執行檔 可執行文件', // 執行檔案 → 可执行文件案
        // 簡 → 繁：電腦用語，但字面在日常也很常用；不轉換時台灣讀者仍看得懂
        '對象 物件',        // 结婚对象 → 結婚物件
        '進程 程序',        // 历史进程 → 歷史程序
        '支持 支援',        // 我支持你 → 我支援你
        '運行 執行',        // 列车运行 → 列車執行
        '循環 迴圈',        // 血液循环 → 血液迴圈
        '函數 函式',        // 三角函数 → 三角函式
        '菜單 選單',        // 餐厅菜单 → 餐廳選單
        '窗口 視窗',        // 售票窗口 → 售票視窗
        '指針 指標',        // 时钟指针 → 時鐘指標
        '消息 訊息',        // 好消息 → 好訊息
        '設備 裝置',        // 医疗设备 → 醫療裝置
        '保存 儲存',        // 保存文物 → 儲存文物
        '刷新 重新整理',    // 刷新纪录 → 重新整理紀錄
        '發佈 釋出',        // 发布会 → 釋出會
        '權限 許可權'       // 台灣也說權限
    ]);

    // 字典是巢狀陣列，最內層為「原文 譯文|原文 譯文|…」格式的字串
    function withoutExcluded(dict) {
        if (Array.isArray(dict)) return dict.map(withoutExcluded);
        if (typeof dict !== 'string') return dict;
        return dict.split('|').filter((entry) => !EXCLUDED_PHRASES.has(entry)).join('|');
    }

    // OpenCC 1.4 解析連續的表意文字描述符（⿰⿱⿲ 等，U+2FF0–2FFF）時，運算量呈指數成長，
    // 約 60 個就會讓頁面卡死。這類符號很多時分段轉換，讓每段的數量有上限；一般文字不受影響
    const MAX_IDC_PER_CALL = 16;

    function limitIdc(convert) {
        return (text) => {
            const parts = text.split(/(?=[\u2FF0-\u2FFF])/); // 每段最多含一個描述符
            if (parts.length <= MAX_IDC_PER_CALL) return convert(text);
            let result = '';
            for (let i = 0; i < parts.length; i += MAX_IDC_PER_CALL) {
                result += convert(parts.slice(i, i + MAX_IDC_PER_CALL).join(''));
            }
            return result;
        };
    }

    const ROUTES = {
        // phraseConfig：OpenCC 的設定名稱；phraseStage：用詞字典在該設定的第幾個步驟
        tw: { glyph: { from: 'tw', to: 'cn' }, phrase: { from: 'twp', to: 'cn' }, phraseConfig: 'tw2sp', phraseStage: 0 },
        cn: { glyph: { from: 'cn', to: 'tw' }, phrase: { from: 'cn', to: 'twp' }, phraseConfig: 's2twp', phraseStage: 1 }
    };

    // 轉換器回傳 { text: 結果, replaced: 換掉的用詞 }
    function createConverter(from, withPhrases) {
        const { Converter, Locale, Trie } = engines[from].lib;
        const route = ROUTES[from];
        if (!withPhrases) {
            const convertGlyphs = limitIdc(Converter(route.glyph));
            return (text) => ({ text: convertGlyphs(text), replaced: [] });
        }
        const config = Locale.configs[route.phraseConfig];
        config.conversionChain = withoutExcluded(config.conversionChain);
        const trace = window.TtoSWords.createTracer(Trie, config, route.phraseStage);
        let official = null;
        return (text) => {
            if (!/[\u2FF0-\u2FFF]/.test(text)) return trace(text);
            // 含有表意文字描述符（很少見）時用官方的轉換，才能維持描述序列的完整，但不列出用詞
            if (!official) official = limitIdc(Converter(route.phrase));
            return { text: official(text), replaced: [] };
        };
    }

    const converterCache = {};
    function getConverter(from, withPhrases = phraseMode) {
        const key = from + (withPhrases ? '-phrase' : '');
        if (!converterCache[key]) converterCache[key] = createConverter(from, withPhrases);
        return converterCache[key];
    }

    const wordList = window.TtoSWords.createWordList({
        glyphOnly: (from, text) => getConverter(from, false)(text).text,
        onChange: () => { if (sides[source].text.value.trim()) convert(); }
    });

    // 兩個引擎檔案都定義同一個全域變數 OpenCC，後載入的會蓋掉先載入的，
    // 因此載入完成時要立即取用，並確認拿到的是需要的那一個
    function takeEngine(from) {
        const lib = window.OpenCC;
        return lib && lib.Locale && lib.Locale.from[from] ? lib : null;
    }

    // 繁 → 簡引擎由 index.html 的 <script id="openccScript" async> 從 CDN 載入（含 SRI）。
    // 載入失敗時要立即告訴使用者，而不是永遠顯示「載入中」。
    const ENGINE_SLOW_MS = 10000;
    const engineScript = document.getElementById('openccScript');

    function watchEngine() {
        if (takeEngine('tw')) {
            engineReady('tw'); // 本檔執行前就已載入完成
            return;
        }
        engineScript.addEventListener('load', () => engineReady('tw'));
        engineScript.addEventListener('error', () => engineFailed('tw'));
        // 若腳本在本檔執行前就已失敗，error 事件已經錯過；
        // window 的 load 事件會等所有 async 腳本結束，屆時仍未就緒即視為失敗
        const checkAfterLoad = () => {
            if (engines.tw.state === 'loading') engineReady('tw');
        };
        if (document.readyState === 'complete') checkAfterLoad();
        else window.addEventListener('load', checkAfterLoad);

        setTimeout(() => {
            if (engines.tw.state === 'loading') {
                showToast('⏳ 轉換引擎載入較慢，請稍候或檢查網路連線', false, 4000);
            }
        }, ENGINE_SLOW_MS);
    }

    // 簡 → 繁引擎：網址與 integrity 寫在 index.html，與另一個引擎放在一起方便升級
    function loadReverseEngine() {
        if (engines.cn.state === 'loading' || engines.cn.state === 'ready') return;
        engines.cn.state = 'loading';
        const script = document.createElement('script');
        script.src = engineScript.dataset.reverseSrc;
        script.integrity = engineScript.dataset.reverseIntegrity;
        script.crossOrigin = 'anonymous';
        script.addEventListener('load', () => engineReady('cn'));
        script.addEventListener('error', () => {
            script.remove(); // 之後可以重試
            engineFailed('cn');
        });
        document.head.appendChild(script);
    }

    function engineReady(from) {
        const engine = engines[from];
        if (engine.state === 'ready') return;
        try {
            engine.lib = takeEngine(from);
            if (!engine.lib) throw new Error('OpenCC is not available');
            getConverter(from);
            engine.state = 'ready';
        } catch (error) {
            console.error('OpenCC init error:', error);
            engineFailed(from);
            return;
        }
        // 引擎就緒前輸入的文字，現在補上轉換
        if (source === from && sides[from].text.value.trim()) convert();
    }

    function engineFailed(from) {
        const engine = engines[from];
        if (engine.state === 'failed' || engine.state === 'ready') return;
        engine.state = 'failed';
        // 已還原的上次結果仍然有效，不要用錯誤訊息蓋掉
        if (source === from && sides[from].text.value.trim() && !hasResult()) {
            showMessage(ENGINE_ERROR_TEXT[from], true);
        }
        if (from === 'tw') {
            showToast('❌ 轉換引擎載入失敗，請檢查網路後重新整理', false, 5000);
        } else {
            // 另一側原本的文字已被清空，讓使用者能找回
            showToast('❌ 簡轉繁字典載入失敗，請檢查網路', false, 8000, switchUndoAction());
        }
    }

    // ── 兩側的內容 ───────────────────────────
    function updateCount(side) {
        const { text, count } = sides[side];
        const len = text.value.length;
        count.textContent = `${formatNumber(len)} 字`;
        const { max, warning, optimal } = CHAR_LIMITS;
        const isSource = side === source; // 上限只針對輸入的那一側
        count.classList.toggle('limit', isSource && len >= max);                      // 紅
        count.classList.toggle('danger', isSource && len > warning && len < max);     // 橙
        count.classList.toggle('warning', isSource && len > optimal && len <= warning); // 黃
    }

    function setText(side, value) {
        const target = sides[side];
        target.text.value = value;
        target.text.placeholder = target.hint;
        target.text.classList.remove('is-error');
        target.allowedLength = value.length;
        updateCount(side);
    }

    // 在結果那一側顯示提示（以 placeholder 呈現，不是內容，不會被複製或轉換）
    function showMessage(message, isError = false) {
        const side = otherSide(source);
        setText(side, '');
        sides[side].text.placeholder = message;
        sides[side].text.classList.toggle('is-error', isError);
    }

    function hasResult() {
        return sides[otherSide(source)].text.value !== '';
    }

    function setSource(side) {
        source = side;
        panels.dataset.source = side; // 樣式依此決定箭頭方向與要突顯的複製按鈕
        const label = side === 'tw' ? '轉換：繁體 → 簡體' : '轉換：簡體 → 繁體';
        convertBtn.title = label;
        convertBtn.setAttribute('aria-label', label);
    }

    // ── Conversion ──────────────────────────
    let debounceTimer = null;

    // 以原文那一側更新另一側。回傳 true 表示確實產生了轉換結果
    function convert() {
        clearTimeout(debounceTimer);
        debounceTimer = null;
        const from = source;
        const raw = sides[from].text.value;
        updateCount(from);

        if (!raw.trim()) {
            setText(otherSide(from), '');
            wordList.update(from, [], 'empty');
            wipeStoredText(); // 手動刪光文字等同按「清除」
            return false;
        }

        if (engines[from].state !== 'ready') {
            if (engines[from].state === 'idle') loadReverseEngine();
            const failed = engines[from].state === 'failed';
            showMessage(failed ? ENGINE_ERROR_TEXT[from] : ENGINE_LOADING_TEXT[from], failed);
            wordList.update(from, [], 'pending');
            // 還不能轉換也要先保存原文，使用者依提示重新整理後才不會遺失
            saveToLocalStorage(raw, '');
            return false;
        }

        try {
            // 標點轉換不改變長度，因此能依位置取出對應的片段，不影響自訂詞彙的比對
            const prepared = punctMode ? window.TtoSPunctuation.convert(from, raw) : raw;
            const convertPart = getConverter(from);
            const { text: result, replaced } = wordList.convert(from, raw,
                (part, start) => convertPart(prepared.slice(start, start + part.length)));
            setText(otherSide(from), result);
            wordList.update(from, replaced, phraseMode ? 'none' : 'glyphOnly');
            syncScroll(from);
            saveToLocalStorage(raw, result);
            return true;
        } catch (error) {
            console.error('Conversion error:', error);
            showMessage('❌ 轉換失敗，請重試', true); // 不留下與原文不符的舊結果
            wordList.update(from, [], 'pending');
            showToast('❌ 轉換失敗，請重試');
            return false;
        }
    }

    function debouncedConvert() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(convert, 80);
    }

    // 兩側一起捲動，看長文時才能對照
    function syncScroll(from) {
        const a = sides[from].text;
        const target = sides[otherSide(from)];
        const b = target.text;
        const range = a.scrollHeight - a.clientHeight;
        const ratio = range > 0 ? a.scrollTop / range : 0;
        b.scrollTop = ratio * (b.scrollHeight - b.clientHeight);
        target.syncedScroll = b.scrollTop;
    }

    function handleScroll(side) {
        const { text, syncedScroll } = sides[side];
        // 由程式捲動造成的事件不可再同步回去，否則兩側會互相拉扯
        if (syncedScroll !== null && Math.abs(text.scrollTop - syncedScroll) < 2) return;
        sides[side].syncedScroll = null;
        syncScroll(side);
    }

    // 使用者主動要求轉換（按鈕 / 快捷鍵）
    function explicitConvert() {
        const from = source;
        const raw = sides[from].text.value;
        if (!raw.trim()) {
            showToast('⚠️ 請先輸入要轉換的文字');
            return false;
        }
        if (from === 'cn' && engines.cn.state === 'failed') loadReverseEngine(); // 重試
        if (convert()) {
            addToHistory(raw, sides[otherSide(from)].text.value);
            return true;
        }
        if (engines[from].state === 'failed') {
            showToast('❌ 轉換引擎載入失敗，請重新整理頁面');
        } else if (engines[from].state === 'loading') {
            showToast('⏳ 轉換引擎載入中，完成後會自動轉換');
        }
        return false;
    }

    // ── 優化1: 增強鍵盤快捷鍵 ───────────────
    const shortcuts = {
        enabled: true,
        list: [
            { keys: `${MOD_KEY}+Enter`, desc: '快速轉換' },
            { keys: `${MOD_KEY}+K`, desc: '清除全部（可用 ' + MOD_KEY + '+Z 復原）' },
            { keys: 'Esc', desc: '清除全部（游標在文字框時）' },
            { keys: `${MOD_KEY}+C`, desc: '複製全部結果（游標在結果那一側且未選取文字時）' },
            { keys: `${MOD_KEY}+/`, desc: '顯示快捷鍵說明' }
        ]
    };

    document.addEventListener('keydown', (e) => {
        if (!shortcuts.enabled || document.querySelector('dialog[open]')) return;
        // 中文輸入法選字中（例如按 Esc 取消選字）不可觸發任何快捷鍵
        if (e.isComposing || e.keyCode === 229) return;

        // 排除 Alt：部分鍵盤的 AltGr 會回報成 Ctrl+Alt
        const mod = (e.ctrlKey || e.metaKey) && !e.altKey;
        // 會與系統或瀏覽器按鍵衝突的組合只認平台主修飾鍵，且不含 Shift。
        // 例如 Mac 的 Ctrl+K 是「刪到行尾」、Ctrl+Shift+C / K 是開發者工具
        const strictMod = (IS_MAC ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey;
        const key = (e.key || '').toLowerCase();

        // Ctrl+Enter / Cmd+Enter: Convert
        if (mod && key === 'enter') {
            e.preventDefault();
            if (explicitConvert()) showToast('⚡ 快速轉換完成');
            trackShortcut('convert');
            return;
        }

        // Ctrl+K / Cmd+K: Clear
        if (strictMod && key === 'k') {
            e.preventDefault();
            clearAll();
            trackShortcut('clear');
            return;
        }

        // Ctrl+Z / Cmd+Z：在剛清除後復原
        if (strictMod && key === 'z' && undoState && undoState.kind === 'clear') {
            e.preventDefault();
            undo();
            return;
        }

        // Ctrl+C 且焦點在結果那一側、沒有選取文字時：複製全部
        // （有選取時保留瀏覽器原生行為，只複製選取的部分）
        const target = sides[otherSide(source)];
        if (strictMod && key === 'c' && document.activeElement === target.text) {
            if (target.text.selectionStart === target.text.selectionEnd) {
                e.preventDefault();
                target.copyBtn.click();
                trackShortcut('copy');
            }
            return;
        }

        // Ctrl+/: Show shortcuts help
        if (mod && (key === '/' || e.code === 'Slash')) {
            e.preventDefault();
            showShortcutsHelp();
            trackShortcut('help');
            return;
        }

        // Escape: Clear (when focused on either side)
        if (key === 'escape' && document.activeElement.value
            && (document.activeElement === sides.tw.text || document.activeElement === sides.cn.text)) {
            e.preventDefault();
            clearAll();
        }
    });

    function showShortcutsHelp() {
        const helpText = shortcuts.list.map(s => `${s.keys}：${s.desc}`).join('\n');
        alert(`⌨️ 鍵盤快捷鍵\n\n${helpText}`);
    }

    function trackShortcut(action) {
        try {
            const count = parseInt(localStorage.getItem('ttos_shortcuts_' + action) || '0', 10);
            localStorage.setItem('ttos_shortcuts_' + action, count + 1);
        } catch (e) { /* storage unavailable */ }
    }

    // ── 優化2: 增強自動保存（多版本歷史）──────
    const STORAGE_KEY = 'ttos_last_conversion';
    const HISTORY_KEY = 'ttos_history';
    const MAX_HISTORY = 10;
    const RETENTION_MS = 86400000; // 24 小時後自動刪除，不只是「不恢復」

    // 內容沒變就沿用原本的時間：還原後的自動重新轉換不應讓 24 小時期限重新起算
    let savedInput = null;
    let savedSource = null;
    let savedAt = 0;

    function saveToLocalStorage(input, output) {
        if (input !== savedInput || source !== savedSource) {
            savedInput = input;
            savedSource = source;
            savedAt = Date.now();
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ input, output, from: source, timestamp: savedAt }));
        } catch (e) {
            console.warn('LocalStorage save failed:', e);
        }
    }

    function removeSaved() {
        savedInput = null;
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* storage unavailable */ }
    }

    // 清空內容時，本機不再留下任何原文或結果（包含歷史記錄）
    let wipeCount = 0;
    function wipeStoredText() {
        wipeCount++;
        removeSaved();
        try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* storage unavailable */ }
    }

    // 時間在未來（系統時鐘被調過）超過期限也視為過期，否則會一直留著；NaN 同樣視為過期
    function isFresh(timestamp) {
        return Math.abs(Date.now() - timestamp) < RETENTION_MS;
    }

    // 依 UTF-16 長度截斷，但不把 emoji 等代理對切成半個（會變成亂碼）
    function clip(text, max) {
        if (text.length <= max) return text;
        const last = text.charCodeAt(max - 1);
        return text.slice(0, last >= 0xD800 && last <= 0xDBFF ? max - 1 : max);
    }

    function formatAge(ms) {
        const minutes = Math.floor(ms / 60000);
        if (minutes < 1) return '剛剛';
        if (minutes < 60) return `${minutes} 分鐘前`;
        return `${Math.floor(minutes / 60)} 小時前`;
    }

    function loadFromLocalStorage() {
        // 被其他網站以 iframe 嵌入時，不顯示先前保存的內容
        if (window.self !== window.top) return;
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (!saved) return;
            const data = JSON.parse(saved);

            // 過期或格式不符的資料直接刪除，避免敏感文字無限期留在瀏覽器
            if (!data || typeof data.input !== 'string' || !data.input || !isFresh(data.timestamp)) {
                removeSaved();
                return;
            }
            // 使用者已經開始輸入（或瀏覽器自動回填），不要覆蓋
            if (sides.tw.text.value || sides.cn.text.value) return;

            setSource(data.from === 'cn' ? 'cn' : 'tw'); // 舊版保存的資料沒有 from，都是繁 → 簡
            savedInput = data.input;
            savedSource = source;
            savedAt = data.timestamp;
            setText(source, data.input);
            if (typeof data.output === 'string') setText(otherSide(source), data.output);
            wordList.update(source, [], 'pending');

            const ageText = formatAge(Date.now() - data.timestamp);
            showToast(ageText === '剛剛' ? '♻️ 已恢復上次的內容' : `♻️ 已恢復 ${ageText}的內容`);
        } catch (e) {
            console.warn('LocalStorage load failed:', e);
            removeSaved(); // 損毀的資料無法還原，留著只會每次都失敗
        }
    }

    // 內容出現時沒有收到輸入事件（還原保存、瀏覽器回填表單、程式載入前就輸入），讓結果與字數跟上
    function syncRestoredInput() {
        phraseToggle.checked = phraseMode;
        punctToggle.checked = punctMode;
        // 程式載入完成前就先在另一側輸入
        const other = otherSide(source);
        if (!sides[source].text.value && sides[other].text.value) setSource(other);
        if (sides[source].text.value && (engines[source].state === 'ready' || !hasResult())) convert();
    }

    // 只在「使用了結果」時記錄（複製、按鈕或快捷鍵轉換），不再記錄打字過程中的每個中間狀態
    function addToHistory(input, output) {
        if (!input || !input.trim() || !output) return;
        try {
            let history = getHistory();
            const entry = {
                input: clip(input, 100), // First 100 chars only
                output: clip(output, 100),
                from: source,
                timestamp: Date.now(),
                inputLength: input.length,
                outputLength: output.length
            };

            if (history[0] && history[0].input === entry.input && history[0].inputLength === entry.inputLength) {
                history[0] = entry; // 重複的就只更新時間
            } else {
                history.unshift(entry);
            }

            history = history.slice(0, MAX_HISTORY);
            localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
        } catch (e) {
            console.warn('History save failed:', e);
        }
    }

    function getHistory() {
        try {
            const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
            if (!Array.isArray(history)) return [];
            const fresh = history.filter(h => h && isFresh(h.timestamp));
            if (fresh.length !== history.length) {
                if (fresh.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(fresh));
                else localStorage.removeItem(HISTORY_KEY);
            }
            return fresh;
        } catch (e) {
            return [];
        }
    }

    function clearHistory() {
        try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
        showToast('🗑️ 歷史記錄已清除');
    }

    // ── 優化3: 智慧字數限制與警告 ───────────
    const CHAR_LIMITS = {
        warning: 8000,   // 警告門檻
        max: 10000,      // 最大限制
        optimal: 5000    // 建議範圍
    };

    let limitWarningShown = false;
    let pasteNoticePending = false;

    // 貼上超過上限時，瀏覽器會依 maxlength 靜默截斷：明確告知使用者被截掉了多少字
    function handlePaste(side, e) {
        const { text } = sides[side];
        const pasted = normalizeNewlines((e.clipboardData && e.clipboardData.getData('text')) || '');
        const selected = text.selectionEnd - text.selectionStart;
        const room = CHAR_LIMITS.max - (text.value.length - selected);
        const overflow = pasted.length - Math.max(0, room);
        if (overflow > 0) {
            pasteNoticePending = true;
            limitWarningShown = true;
            setTimeout(() => {
                pasteNoticePending = false;
                showOverflow(overflow);
            }, 0);
        }
    }

    const normalizeNewlines = (text) => text.replace(/\r\n?/g, '\n');

    function showOverflow(overflow) {
        showToast(`🛑 超過 ${formatNumber(CHAR_LIMITS.max)} 字上限，貼上內容的最後 ${formatNumber(overflow)} 字未加入`, false, 4500);
    }

    const isEmpty = () => !sides.tw.text.value && !sides.cn.text.value;

    // 「貼上」按鈕：只在兩側都沒有內容時顯示。瀏覽器可能會先詢問是否允許讀取剪貼簿
    async function pasteInto(side) {
        let pasted;
        try {
            pasted = normalizeNewlines(await navigator.clipboard.readText());
        } catch (e) {
            showToast(IS_TOUCH ? '⚠️ 無法讀取剪貼簿，請長按文字框貼上' : `⚠️ 無法讀取剪貼簿，請在文字框按 ${MOD_KEY}+V`, false, 4000);
            return;
        }
        if (!isEmpty()) return; // 等待允許時使用者已自行輸入，不可覆蓋
        if (!pasted.trim()) {
            showToast('⚠️ 剪貼簿沒有文字');
            return;
        }
        const { text } = sides[side];
        text.value = clip(pasted, CHAR_LIMITS.max);
        const overflow = pasted.length - text.value.length;
        handleInput(side, { isComposing: false });
        convert();
        if (overflow > 0) showOverflow(overflow);
        focusSource();
    }

    // 已滿時瀏覽器會直接擋下輸入且不觸發 input 事件：告知使用者為什麼打不進去
    function handleBeforeInput(side, e) {
        const { text } = sides[side];
        if (e.isComposing || !/^insert(Text|LineBreak|FromDrop)$/.test(e.inputType)) return;
        const selected = text.selectionEnd - text.selectionStart;
        if (text.value.length - selected >= CHAR_LIMITS.max) {
            showToast(`🛑 已達字數上限 ${formatNumber(CHAR_LIMITS.max)} 字`);
        }
    }

    function handleInput(side, e) {
        if (undoState && undoState.kind === 'clear') {
            forgetUndo(); // 使用者已開始新的輸入，清除的內容不再可復原
            hideToast();
        }
        if (side !== source) switchSource(side);

        const { text, allowedLength } = sides[side];
        // Hard limit（maxlength 之外的保險）。輸入法組字中不可改寫內容，
        // 否則會把注音符號留在文章裡、選好的字反而消失；等組字結束再檢查
        const limit = Math.max(CHAR_LIMITS.max, allowedLength);
        if (!e.isComposing && text.value.length > limit) text.value = clip(text.value, limit);
        const len = text.value.length;
        if (!e.isComposing) sides[side].allowedLength = len;

        updateCount(side);

        if (pasteNoticePending) {
            // 截斷提示由 paste 處理器顯示
        } else if (e.isComposing) {
            // 組字中的長度只是暫時的，不提示
        } else if (len >= CHAR_LIMITS.max) {
            showToast(`🛑 已達字數上限 ${formatNumber(CHAR_LIMITS.max)} 字`);
            limitWarningShown = true;
        } else if (len > CHAR_LIMITS.warning && !limitWarningShown) {
            // Warning at 80%
            showToast(`⚠️ 字數接近上限 (${formatNumber(len)} / ${formatNumber(CHAR_LIMITS.max)})`, false, 3000);
            limitWarningShown = true;
        }

        // Reset warning flag when below threshold
        if (len <= CHAR_LIMITS.warning) {
            limitWarningShown = false;
        }

        debouncedConvert();
    }

    for (const side of ['tw', 'cn']) {
        const { text, copyBtn, pasteBtn } = sides[side];
        text.addEventListener('paste', (e) => handlePaste(side, e));
        text.addEventListener('beforeinput', (e) => handleBeforeInput(side, e));
        text.addEventListener('input', (e) => handleInput(side, e));
        text.addEventListener('compositionend', (e) => handleInput(side, e));
        text.addEventListener('scroll', () => handleScroll(side), { passive: true });
        copyBtn.addEventListener('click', () => copySide(side));
        pasteBtn.addEventListener('click', () => pasteInto(side));
        pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.readText); // 例如以 http 開啟時不支援
    }

    // 準備在空白的簡體側輸入：先開始下載字典，縮短等待
    sides.cn.text.addEventListener('focus', () => {
        if (isEmpty()) loadReverseEngine();
    });

    // ── 復原：清除，以及改在另一側輸入 ─────────
    const UNDO_MS = 60000; // 逾時後不再保留文字，避免在共用電腦上被他人找回
    let undoState = null;  // { kind: 'clear' | 'switch', side, text }
    let undoTimer = null;

    function rememberUndo(kind, side, text) {
        clearTimeout(undoTimer);
        undoState = { kind, side, text };
        undoTimer = setTimeout(forgetUndo, UNDO_MS);
    }

    function forgetUndo() {
        clearTimeout(undoTimer);
        undoState = null;
    }

    function undo() {
        if (!undoState) return;
        const { side, text } = undoState;
        forgetUndo();
        setSource(side);
        setText(side, text);
        focusSource();
        convert();
        showToast('↩️ 已復原');
    }

    // 使用者改在另一側輸入：原本的原文會被新的轉換結果取代，提供復原
    function switchSource(side) {
        const previousSide = source;
        const previousText = sides[previousSide].text.value;
        setSource(side);
        updateCount(previousSide);
        if (previousText.trim()) {
            rememberUndo('switch', previousSide, previousText);
            showToast(side === 'cn' ? '🔄 已改為簡體 → 繁體' : '🔄 已改為繁體 → 簡體', false, 8000, switchUndoAction());
        }
    }

    function switchUndoAction() {
        return undoState && undoState.kind === 'switch' ? { label: '復原', onClick: undo } : null;
    }

    function clearAll() {
        const previous = sides[source].text.value;
        setText(source, '');
        limitWarningShown = false;
        convert(); // 清空另一側，並刪除保存的內容
        forgetUndo();
        focusSource();

        if (previous) {
            rememberUndo('clear', source, previous);
            showToast(IS_TOUCH ? '🧹 已清除' : `🧹 已清除 · 按 ${MOD_KEY}+Z 可復原`, false, 6000,
                { label: '復原', onClick: undo });
        }
    }

    // 觸控裝置上聚焦會彈出螢幕鍵盤，遮住底部的「復原」按鈕
    function focusSource() {
        if (!IS_TOUCH) sides[source].text.focus();
    }

    // ── Events ──────────────────────────────
    convertBtn.addEventListener('click', () => {
        explicitConvert();
        convertBtn.style.transform = 'scale(0.9)';
        setTimeout(() => { convertBtn.style.transform = ''; }, 150);
    });

    clearBtn.addEventListener('click', clearAll);

    // ── Copy to clipboard ───────────────────
    async function copySide(side) {
        const isResult = side !== source;
        // 若輸入後還在 debounce 中，先完成轉換，避免複製到舊結果
        if (isResult && sides[source].text.value.trim()
            && (engines[source].state === 'ready' || debounceTimer)) convert();

        // 先記下內容：等待剪貼簿期間使用者可能已修改
        const original = sides[source].text.value;
        const wipesBefore = wipeCount;
        const text = sides[side].text.value;
        if (!text) {
            showToast('⚠️ 沒有可複製的內容');
            return;
        }

        let ok = false;
        try {
            await navigator.clipboard.writeText(text);
            ok = true;
        } catch {
            ok = fallbackCopy(text);
        }

        if (ok) {
            showToast('✅ 已複製到剪貼簿', true);
            setCopiedState(side, true);
            // 等待期間已清除的話，不可再把內容寫回歷史
            if (isResult && wipeCount === wipesBefore) addToHistory(original, text);
            trackEvent('copy', { length: text.length });
        } else {
            showToast('❌ 複製失敗，請手動選取複製');
        }
    }

    function fallbackCopy(text) {
        const previousFocus = document.activeElement;
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try {
            ok = document.execCommand('copy'); // 失敗時回傳 false，不一定會丟例外
        } catch {
            ok = false;
        }
        document.body.removeChild(ta);
        if (previousFocus && previousFocus.focus) previousFocus.focus();
        return ok;
    }

    function setCopiedState(side, on) {
        const { copyBtn } = sides[side];
        clearTimeout(sides[side].copiedTimer);
        copyBtn.classList.toggle('copied', on);
        copyBtn.querySelector('.icon-copy').classList.toggle('is-hidden', on);
        copyBtn.querySelector('.icon-check').classList.toggle('is-hidden', !on);
        copyBtn.querySelector('.copy-label').textContent = on ? '已複製' : '複製';
        if (on) sides[side].copiedTimer = setTimeout(() => setCopiedState(side, false), 2000);
    }

    // ── Toast notification ──────────────────
    let toastTimer = null;

    function hideToast() {
        clearTimeout(toastTimer);
        toast.classList.remove('show');
    }

    // action（選填）：{ label, onClick }，在提示中加上一個按鈕
    function showToast(msg, success, duration = 2200, action = null) {
        clearTimeout(toastTimer);
        toast.textContent = msg;
        if (action) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'toast-action';
            btn.textContent = action.label;
            btn.addEventListener('click', action.onClick);
            toast.appendChild(btn);
        }
        toast.classList.toggle('success', !!success);
        toast.classList.add('show');
        toastTimer = setTimeout(hideToast, duration);
    }

    // 手機的螢幕鍵盤會蓋住畫面底部：把提示往上移到可見範圍內
    const viewport = window.visualViewport;
    if (IS_TOUCH && viewport) {
        const liftToast = () => {
            const covered = window.innerHeight - viewport.height - viewport.offsetTop;
            toast.style.marginBottom = covered > 0 ? `${covered}px` : '';
        };
        viewport.addEventListener('resize', liftToast);
        viewport.addEventListener('scroll', liftToast);
    }

    // ── 兩岸用詞轉換開關 ─────────────────────
    phraseToggle.addEventListener('change', () => {
        phraseMode = phraseToggle.checked;
        try { localStorage.setItem(PHRASE_KEY, phraseMode ? '1' : '0'); } catch (e) { /* ignore */ }

        if (sides[source].text.value) convert();
        const examples = source === 'tw' ? '軟體→软件、網路→网络' : '软件→軟體、网络→網路';
        showToast(phraseMode
            ? `🔁 已開啟兩岸用詞轉換：${examples}（可能改變原意，請校對）`
            : '🔤 已關閉兩岸用詞轉換：只轉換字形', false, 3500);
    });

    punctToggle.addEventListener('change', () => {
        punctMode = punctToggle.checked;
        try { localStorage.setItem(PUNCT_KEY, punctMode ? '1' : '0'); } catch (e) { /* ignore */ }
        if (sides[source].text.value) convert();
        const example = source === 'tw' ? '「」→ “”、『』→ ‘’' : '“”→「」、‘’→『』';
        showToast(punctMode ? `🔁 已開啟標點轉換：${example}` : '🔤 已關閉標點轉換：保留原本的引號', false, 3000);
    });

    // ── Analytics ───────────────────────────
    // 僅輸出到本機 console，不會傳送到任何伺服器
    function trackEvent(action, data) {
        console.log(`[Analytics] ${action}:`, data);
    }

    // ── 依平台顯示正確的修飾鍵（Mac 顯示 ⌘）──
    if (IS_MAC) {
        document.querySelectorAll('kbd[data-mod]').forEach(k => { k.textContent = '⌘'; });
    }

    // ── Initialize ──────────────────────────
    setSource('tw');
    watchEngine();

    function init() {
        loadFromLocalStorage();
        syncRestoredInput();
        const historyCount = getHistory().length; // 也會順便清除過期的歷史記錄
        trackEvent('page_load', { historyCount });

        let stats = {};
        try {
            stats = {
                shortcuts: {
                    convert: localStorage.getItem('ttos_shortcuts_convert') || 0,
                    clear: localStorage.getItem('ttos_shortcuts_clear') || 0,
                    copy: localStorage.getItem('ttos_shortcuts_copy') || 0
                },
                historyEntries: historyCount
            };
        } catch (e) { /* storage unavailable */ }
        console.log('📊 TtoS Stats:', stats);
    }

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // 按「上一頁」返回時，瀏覽器可能重新載入並回填表單，也可能直接從快取恢復整個頁面
    window.addEventListener('pageshow', (e) => {
        if (!e.persisted) {
            syncRestoredInput();
        } else if (savedInput !== null && !isFresh(savedAt)) {
            // 從快取恢復時畫面與狀態都還在，不必重新轉換或保存，但過期的內容要清掉
            setText(source, '');
            convert();
        }
    });

    // 離開頁面時，把還在等待（debounce）的最後一次變更存好或刪除
    window.addEventListener('pagehide', () => {
        if (debounceTimer) convert();
        forgetUndo();
    });

    // ── Expose to window for debugging ──────
    window.TtoS = {
        version: '1.7.0',
        getHistory,
        clearHistory,
        shortcuts
    };

})();
