/* ========================================
   繁簡轉換器 — Script
   ======================================== */

(function () {
    'use strict';

    // DOM elements
    const inputText = document.getElementById('inputText');
    const outputText = document.getElementById('outputText');
    const inputCount = document.getElementById('inputCount');
    const outputCount = document.getElementById('outputCount');
    const convertBtn = document.getElementById('convertBtn');
    const clearBtn = document.getElementById('clearBtn');
    const copyBtn = document.getElementById('copyBtn');
    const toast = document.getElementById('toast');
    const phraseToggle = document.getElementById('phraseToggle');

    const PLACEHOLDER_TEXT = '轉換結果將顯示在這裡...';
    const ENGINE_ERROR_TEXT = '❌ 轉換引擎載入失敗，請檢查網路連線（或廣告阻擋器）後重新整理頁面。';
    const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';
    const IS_TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);

    // 加上千分位，例如 10,000
    const formatNumber = (n) => n.toLocaleString('en-US');

    // OpenCC converter: Traditional (tw) → Simplified (cn)
    //   tw  ：只轉換字形（軟體 → 软体）
    //   twp ：同時轉換兩岸慣用詞（軟體 → 软件、網路 → 网络）
    let converter = null;
    let isConverterReady = false;
    let engineFailed = false;

    // ── 兩岸用詞轉換開關（預設關閉，記住使用者的選擇）──
    const PHRASE_KEY = 'ttos_phrase_mode';
    let phraseMode = false;
    try { phraseMode = localStorage.getItem(PHRASE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
    phraseToggle.checked = phraseMode;

    // OpenCC 1.4 的用詞字典中，這些條目會在日常句子裡誤配，因此排除：
    //   行程 進程        ：旅遊行程 → 旅游进程、一行程式碼 → 一进程式码
    //   執行檔 可執行文件：執行檔案 → 可执行文件案
    // 升級 OpenCC 時請以 tests/conversion.spec.js 確認是否仍需要
    const EXCLUDED_PHRASES = new Set(['行程 進程', '執行檔 可執行文件']);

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

    function createConverter(from) {
        return limitIdc(from === 'twp'
            ? OpenCC.ConverterFactory(withoutExcluded(OpenCC.Locale.from.twp), OpenCC.Locale.to.cn)
            : OpenCC.Converter({ from, to: 'cn' }));
    }

    const converterCache = {};
    function buildConverter() {
        const from = phraseMode ? 'twp' : 'tw';
        if (!converterCache[from]) converterCache[from] = createConverter(from);
        converter = converterCache[from];
    }

    // 轉換引擎由 index.html 的 <script id="openccScript" async> 從 CDN 載入（含 SRI）。
    // 載入失敗時要立即告訴使用者，而不是永遠顯示「載入中」。
    const ENGINE_SLOW_MS = 10000;

    function watchEngine() {
        if (typeof OpenCC !== 'undefined') {
            initConverter(); // 本檔執行前就已載入完成
            return;
        }
        const script = document.getElementById('openccScript');
        if (script) {
            script.addEventListener('load', initConverter);
            script.addEventListener('error', failEngine);
        }
        // 若腳本在本檔執行前就已失敗，error 事件已經錯過；
        // window 的 load 事件會等所有 async 腳本結束，屆時仍未定義即視為失敗
        const checkAfterLoad = () => {
            if (typeof OpenCC === 'undefined') failEngine();
            else initConverter();
        };
        if (document.readyState === 'complete') checkAfterLoad();
        else window.addEventListener('load', checkAfterLoad);

        setTimeout(() => {
            if (!isConverterReady && !engineFailed) {
                showToast('⏳ 轉換引擎載入較慢，請稍候或檢查網路連線', false, 4000);
            }
        }, ENGINE_SLOW_MS);
    }

    function initConverter() {
        if (isConverterReady) return;
        if (typeof OpenCC === 'undefined') {
            failEngine();
            return;
        }
        try {
            buildConverter();
            isConverterReady = true;
            engineFailed = false;
        } catch (error) {
            console.error('OpenCC init error:', error);
            failEngine();
            return;
        }
        // 引擎就緒前輸入的文字，現在補上轉換
        if (inputText.value.trim()) convert();
    }

    function failEngine() {
        if (engineFailed || isConverterReady) return;
        engineFailed = true;
        // 已還原的上次結果仍然有效，不要用錯誤訊息蓋掉
        if (inputText.value.trim() && !hasOutput()) showPlaceholder(ENGINE_ERROR_TEXT, true);
        showToast('❌ 轉換引擎載入失敗，請檢查網路後重新整理', false, 5000);
    }

    // 在結果區顯示提示文字（不是轉換結果，不可被複製）
    function showPlaceholder(message, isError = false) {
        const span = document.createElement('span');
        span.className = isError ? 'placeholder-text is-error' : 'placeholder-text';
        span.lang = 'zh-Hant';
        span.textContent = message;
        outputText.replaceChildren(span);
        outputCount.textContent = '0 字';
    }

    // ── Conversion ──────────────────────────
    let debounceTimer = null;

    // 回傳 true 表示確實產生了轉換結果
    function convert() {
        clearTimeout(debounceTimer);
        debounceTimer = null;
        const raw = inputText.value;
        inputCount.textContent = `${formatNumber(raw.length)} 字`;
        updateCharCountDisplay(raw.length);

        if (!raw.trim()) {
            showPlaceholder(PLACEHOLDER_TEXT);
            wipeStoredText(); // 手動刪光文字等同按「清除」
            return false;
        }

        if (engineFailed || !isConverterReady) {
            if (engineFailed) showPlaceholder(ENGINE_ERROR_TEXT, true);
            else showPlaceholder('⏳ 載入轉換引擎中...');
            // 還不能轉換也要先保存原文，使用者依提示重新整理後才不會遺失
            saveToLocalStorage(raw, '');
            return false;
        }

        try {
            const result = converter(raw);
            outputText.textContent = result;
            outputCount.textContent = `${formatNumber(result.length)} 字`;
            syncOutputScroll();
            saveToLocalStorage(raw, result);
            return true;
        } catch (error) {
            console.error('Conversion error:', error);
            showPlaceholder('❌ 轉換失敗，請重試', true); // 不留下與輸入不符的舊結果
            showToast('❌ 轉換失敗，請重試');
            return false;
        }
    }

    function debouncedConvert() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(convert, 80);
    }

    // 讓結果區跟著輸入區捲動，輸入長文時才看得到對應的結果
    function syncOutputScroll() {
        const range = inputText.scrollHeight - inputText.clientHeight;
        const ratio = range > 0 ? inputText.scrollTop / range : 0;
        outputText.scrollTop = ratio * (outputText.scrollHeight - outputText.clientHeight);
    }
    inputText.addEventListener('scroll', syncOutputScroll, { passive: true });

    // 使用者主動要求轉換（按鈕 / 快捷鍵）
    function explicitConvert() {
        if (!inputText.value.trim()) {
            showToast('⚠️ 請先輸入要轉換的文字');
            return false;
        }
        if (convert()) {
            addToHistory(inputText.value, outputText.textContent);
            return true;
        }
        if (engineFailed) {
            showToast('❌ 轉換引擎載入失敗，請重新整理頁面');
        } else if (!isConverterReady) {
            showToast('⏳ 轉換引擎載入中，完成後會自動轉換');
        }
        return false;
    }

    function hasOutput() {
        return !outputText.querySelector('.placeholder-text') && outputText.textContent.length > 0;
    }

    // ── 優化1: 增強鍵盤快捷鍵 ───────────────
    const shortcuts = {
        enabled: true,
        list: [
            { keys: `${MOD_KEY}+Enter`, desc: '快速轉換' },
            { keys: `${MOD_KEY}+K`, desc: '清除全部（可用 ' + MOD_KEY + '+Z 復原）' },
            { keys: 'Esc', desc: '清除全部（游標在輸入框時）' },
            { keys: `${MOD_KEY}+C`, desc: '複製全部結果（焦點在結果區且未選取文字時）' },
            { keys: `${MOD_KEY}+/`, desc: '顯示快捷鍵說明' }
        ]
    };

    document.addEventListener('keydown', (e) => {
        if (!shortcuts.enabled) return;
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
        if (strictMod && key === 'z' && lastCleared !== null && inputText.value === '') {
            e.preventDefault();
            undoClear();
            return;
        }

        // Ctrl+C 且焦點在結果區、沒有選取文字時：複製全部
        // （有選取時保留瀏覽器原生行為，只複製選取的部分）
        if (strictMod && key === 'c' && document.activeElement === outputText) {
            const sel = window.getSelection();
            if (!sel || sel.isCollapsed || !sel.toString()) {
                e.preventDefault();
                copyBtn.click();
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

        // Escape: Clear (when focused on input)
        if (key === 'escape' && document.activeElement === inputText && inputText.value) {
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
    let savedAt = 0;

    function saveToLocalStorage(input, output) {
        if (input !== savedInput) {
            savedInput = input;
            savedAt = Date.now();
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ input, output, timestamp: savedAt }));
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
            if (inputText.value) return;

            savedInput = data.input;
            savedAt = data.timestamp;
            inputText.value = data.input;
            if (typeof data.output === 'string' && data.output) {
                outputText.textContent = data.output;
                outputCount.textContent = `${formatNumber(data.output.length)} 字`;
            }
            inputCount.textContent = `${formatNumber(inputText.value.length)} 字`;
            updateCharCountDisplay(inputText.value.length);

            const ageText = formatAge(Date.now() - data.timestamp);
            showToast(ageText === '剛剛' ? '♻️ 已恢復上次的內容' : `♻️ 已恢復 ${ageText}的內容`);
        } catch (e) {
            console.warn('LocalStorage load failed:', e);
            removeSaved(); // 損毀的資料無法還原，留著只會每次都失敗
        }
    }

    // 內容不是由使用者輸入而來時（還原保存、瀏覽器自動回填表單），讓結果與字數跟上
    function syncRestoredInput() {
        phraseToggle.checked = phraseMode;
        if (inputText.value && (isConverterReady || !hasOutput())) convert();
    }

    // 只在「使用了結果」時記錄（複製、按鈕或快捷鍵轉換），不再記錄打字過程中的每個中間狀態
    function addToHistory(input, output) {
        if (!input || !input.trim() || !output) return;
        try {
            let history = getHistory();
            const entry = {
                input: clip(input, 100), // First 100 chars only
                output: clip(output, 100),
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
    inputText.addEventListener('paste', (e) => {
        const data = (e.clipboardData && e.clipboardData.getData('text')) || '';
        const pasted = data.replace(/\r\n?/g, '\n');
        const selected = inputText.selectionEnd - inputText.selectionStart;
        const room = CHAR_LIMITS.max - (inputText.value.length - selected);
        const overflow = pasted.length - Math.max(0, room);
        if (overflow > 0) {
            pasteNoticePending = true;
            limitWarningShown = true;
            setTimeout(() => {
                pasteNoticePending = false;
                showToast(`🛑 超過 ${formatNumber(CHAR_LIMITS.max)} 字上限，貼上內容的最後 ${formatNumber(overflow)} 字未加入`, false, 4500);
            }, 0);
        }
    });

    // 已滿時瀏覽器會直接擋下輸入且不觸發 input 事件：告知使用者為什麼打不進去
    inputText.addEventListener('beforeinput', (e) => {
        if (e.isComposing || !/^insert(Text|LineBreak|FromDrop)$/.test(e.inputType)) return;
        const selected = inputText.selectionEnd - inputText.selectionStart;
        if (inputText.value.length - selected >= CHAR_LIMITS.max) {
            showToast(`🛑 已達字數上限 ${formatNumber(CHAR_LIMITS.max)} 字`);
        }
    });

    function handleInput(e) {
        if (lastCleared !== null) {
            forgetCleared(); // 使用者已開始新的輸入，清除的內容不再可復原
            hideToast();
        }

        // Hard limit（maxlength 之外的保險）。輸入法組字中不可改寫內容，
        // 否則會把注音符號留在文章裡、選好的字反而消失；等組字結束再檢查
        if (!e.isComposing && inputText.value.length > CHAR_LIMITS.max) {
            inputText.value = clip(inputText.value, CHAR_LIMITS.max);
        }
        const len = inputText.value.length;

        updateCharCountDisplay(len);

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

    inputText.addEventListener('input', handleInput);
    inputText.addEventListener('compositionend', handleInput);

    function updateCharCountDisplay(len) {
        const { max, warning, optimal } = CHAR_LIMITS;
        inputCount.classList.toggle('limit', len >= max);                      // 紅
        inputCount.classList.toggle('danger', len > warning && len < max);     // 橙
        inputCount.classList.toggle('warning', len > optimal && len <= warning); // 黃
    }

    // ── Clear（可復原）────────────────────────
    const UNDO_MS = 60000; // 逾時後不再保留已清除的文字，避免在共用電腦上被他人找回
    let lastCleared = null;
    let undoTimer = null;

    function forgetCleared() {
        clearTimeout(undoTimer);
        lastCleared = null;
    }

    function clearAll() {
        const previous = inputText.value;
        inputText.value = '';
        limitWarningShown = false;
        convert(); // 重設結果與字數，並刪除保存的內容
        focusInput();

        if (previous) {
            forgetCleared();
            lastCleared = previous;
            undoTimer = setTimeout(forgetCleared, UNDO_MS);
            showToast(IS_TOUCH ? '🧹 已清除' : `🧹 已清除 · 按 ${MOD_KEY}+Z 可復原`, false, 6000,
                { label: '復原', onClick: undoClear });
        }
    }

    function undoClear() {
        if (lastCleared === null) return;
        inputText.value = lastCleared;
        forgetCleared();
        focusInput();
        convert();
        showToast('↩️ 已復原');
    }

    // 觸控裝置上聚焦會彈出螢幕鍵盤，遮住底部的「復原」按鈕
    function focusInput() {
        if (!IS_TOUCH) inputText.focus();
    }

    // ── Events ──────────────────────────────
    convertBtn.addEventListener('click', () => {
        explicitConvert();
        convertBtn.style.transform = 'scale(0.9)';
        setTimeout(() => { convertBtn.style.transform = ''; }, 150);
    });

    clearBtn.addEventListener('click', clearAll);

    // ── Copy to clipboard ───────────────────
    copyBtn.addEventListener('click', async () => {
        // 若輸入後還在 debounce 中，先完成轉換，避免複製到舊結果
        if (inputText.value.trim() && (isConverterReady || debounceTimer)) convert();

        // 先記下原文：等待剪貼簿期間使用者可能已修改輸入
        const source = inputText.value;
        const wipesBefore = wipeCount;
        const text = outputText.textContent;
        if (!text || !hasOutput()) {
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
            setCopiedState(true);
            // 等待期間已清除的話，不可再把內容寫回歷史
            if (wipeCount === wipesBefore) addToHistory(source, text);
            trackEvent('copy', { length: text.length });
        } else {
            showToast('❌ 複製失敗，請手動選取複製');
        }
    });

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

    let copiedTimer = null;

    function setCopiedState(on) {
        const iconCopy = copyBtn.querySelector('.icon-copy');
        const iconCheck = copyBtn.querySelector('.icon-check');
        const label = copyBtn.querySelector('.copy-label');

        clearTimeout(copiedTimer);
        copyBtn.classList.toggle('copied', on);
        iconCopy.classList.toggle('is-hidden', on);
        iconCheck.classList.toggle('is-hidden', !on);
        label.textContent = on ? '已複製' : '複製';
        if (on) copiedTimer = setTimeout(() => setCopiedState(false), 2000);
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

        if (isConverterReady) {
            try {
                buildConverter();
            } catch (error) {
                console.error('OpenCC init error:', error);
                showToast('❌ 切換失敗，請重新整理頁面');
                return;
            }
            if (inputText.value) convert();
        }
        showToast(phraseMode
            ? '🔁 已開啟兩岸用詞轉換：軟體→软件、網路→网络（可能改變原意，請校對）'
            : '🔤 已關閉兩岸用詞轉換：只轉換字形', false, 3500);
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
            inputText.value = '';
            convert();
        }
    });

    // 離開頁面時，把還在等待（debounce）的最後一次變更存好或刪除
    window.addEventListener('pagehide', () => {
        if (debounceTimer) convert();
        forgetCleared();
    });

    // ── Expose to window for debugging ──────
    window.TtoS = {
        version: '1.3.1',
        getHistory,
        clearHistory,
        shortcuts
    };

})();
