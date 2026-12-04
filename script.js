/* ========================================
   繁簡轉換器 — Script (增強版 v1.2)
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

    const PLACEHOLDER_HTML = '<span class="placeholder-text">轉換結果將顯示在這裡...</span>';
    const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';
    const IS_TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);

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

    const converterCache = {};
    function buildConverter() {
        const from = phraseMode ? 'twp' : 'tw';
        if (!converterCache[from]) converterCache[from] = OpenCC.Converter({ from, to: 'cn' });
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
        if (inputText.value.trim()) showEngineError();
        showToast('❌ 轉換引擎載入失敗，請檢查網路後重新整理', false, 5000);
    }

    function showEngineError() {
        outputText.innerHTML = '<span class="placeholder-text">❌ 轉換引擎載入失敗，請檢查網路連線（或廣告阻擋器）後重新整理頁面。</span>';
        outputCount.textContent = '0 字';
    }

    // ── Conversion ──────────────────────────
    let debounceTimer = null;

    // 回傳 true 表示確實產生了轉換結果
    function convert() {
        clearTimeout(debounceTimer);
        const raw = inputText.value;
        inputCount.textContent = `${raw.length} 字`;
        updateCharCountDisplay(raw.length);

        if (!raw.trim()) {
            outputText.innerHTML = PLACEHOLDER_HTML;
            outputCount.textContent = '0 字';
            return false;
        }

        if (engineFailed) {
            showEngineError();
            return false;
        }

        if (!isConverterReady) {
            outputText.innerHTML = '<span class="placeholder-text">⏳ 載入轉換引擎中...</span>';
            outputCount.textContent = '0 字';
            return false;
        }

        try {
            const result = converter(raw);
            outputText.textContent = result;
            outputCount.textContent = `${result.length} 字`;
            saveToLocalStorage(raw, result);
            return true;
        } catch (error) {
            console.error('Conversion error:', error);
            showToast('❌ 轉換失敗，請重試');
            return false;
        }
    }

    function debouncedConvert() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(convert, 80);
    }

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
            { keys: `${MOD_KEY}+/`, desc: '顯示快捷鍵幫助' }
        ]
    };

    document.addEventListener('keydown', (e) => {
        if (!shortcuts.enabled) return;
        // 中文輸入法選字中（例如按 Esc 取消選字）不可觸發任何快捷鍵
        if (e.isComposing || e.keyCode === 229) return;

        const mod = e.ctrlKey || e.metaKey;
        const key = (e.key || '').toLowerCase();

        // Ctrl+Enter / Cmd+Enter: Convert
        if (mod && key === 'enter') {
            e.preventDefault();
            if (explicitConvert()) showToast('⚡ 快速轉換完成');
            trackShortcut('convert');
            return;
        }

        // Ctrl+K / Cmd+K: Clear
        if (mod && key === 'k') {
            e.preventDefault();
            clearAll();
            trackShortcut('clear');
            return;
        }

        // Ctrl+Z / Cmd+Z：在剛清除後復原
        if (mod && key === 'z' && !e.shiftKey && lastCleared !== null && inputText.value === '') {
            e.preventDefault();
            undoClear();
            return;
        }

        // Ctrl+C 且焦點在結果區、沒有選取文字時：複製全部
        // （有選取時保留瀏覽器原生行為，只複製選取的部分）
        if (mod && key === 'c' && document.activeElement === outputText) {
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

    function saveToLocalStorage(input, output) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                input,
                output,
                timestamp: Date.now()
            }));
        } catch (e) {
            console.warn('LocalStorage save failed:', e);
        }
    }

    function formatAge(ms) {
        const minutes = Math.floor(ms / 60000);
        if (minutes < 1) return '剛剛';
        if (minutes < 60) return `${minutes} 分鐘前`;
        return `${Math.floor(minutes / 60)} 小時前`;
    }

    function loadFromLocalStorage() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (!saved) return;
            const data = JSON.parse(saved);
            const age = Date.now() - (data.timestamp || 0);

            // 過期資料直接刪除，避免敏感文字無限期留在瀏覽器
            if (!(age < RETENTION_MS)) {
                localStorage.removeItem(STORAGE_KEY);
                return;
            }
            // 使用者已經開始輸入（或瀏覽器自動回填），不要覆蓋
            if (inputText.value) return;

            inputText.value = data.input || '';
            if (data.output) {
                outputText.textContent = data.output;
                outputCount.textContent = `${data.output.length} 字`;
            }
            inputCount.textContent = `${inputText.value.length} 字`;
            updateCharCountDisplay(inputText.value.length);

            const ageText = formatAge(age);
            showToast(ageText === '剛剛' ? '♻️ 已恢復上次的內容' : `♻️ 已恢復 ${ageText}的內容`);
        } catch (e) {
            console.warn('LocalStorage load failed:', e);
        }
    }

    // 只在「使用了結果」時記錄（複製、按鈕或快捷鍵轉換），不再記錄打字過程中的每個中間狀態
    function addToHistory(input, output) {
        if (!input || !input.trim() || !output) return;
        try {
            let history = getHistory();
            const entry = {
                input: input.substring(0, 100), // First 100 chars only
                output: output.substring(0, 100),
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
            const fresh = history.filter(h => h && Date.now() - h.timestamp < RETENTION_MS);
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

    // ── 優化3: 智能字數限制與警告 ───────────
    const CHAR_LIMITS = {
        warning: 8000,   // 警告閾值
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
                showToast(`🛑 超過 ${CHAR_LIMITS.max} 字上限，貼上內容的最後 ${overflow} 字未加入`, false, 4500);
            }, 0);
        }
    });

    inputText.addEventListener('input', function () {
        lastCleared = null; // 使用者已開始新的輸入，清除的內容不再可復原

        // Hard limit（maxlength 之外的保險）
        if (this.value.length > CHAR_LIMITS.max) {
            this.value = this.value.substring(0, CHAR_LIMITS.max);
        }
        const len = this.value.length;

        updateCharCountDisplay(len);

        if (pasteNoticePending) {
            // 截斷提示由 paste 處理器顯示
        } else if (len >= CHAR_LIMITS.max) {
            showToast(`🛑 已達字數上限 ${CHAR_LIMITS.max} 字`);
            limitWarningShown = true;
        } else if (len >= CHAR_LIMITS.warning && !limitWarningShown) {
            // Warning at 80%
            showToast(`⚠️ 字數接近上限 (${len}/${CHAR_LIMITS.max})`, false, 3000);
            limitWarningShown = true;
        }

        // Reset warning flag when below threshold
        if (len < CHAR_LIMITS.warning) {
            limitWarningShown = false;
        }

        debouncedConvert();
    });

    function updateCharCountDisplay(len) {
        if (len > CHAR_LIMITS.warning) {
            inputCount.style.color = '#f59e0b'; // Orange
        } else if (len > CHAR_LIMITS.optimal) {
            inputCount.style.color = '#fbbf24'; // Yellow
        } else {
            inputCount.style.color = ''; // Default
        }
    }

    // ── Clear（可復原）────────────────────────
    let lastCleared = null;

    function clearAll() {
        const previous = inputText.value;
        clearTimeout(debounceTimer);
        inputText.value = '';
        outputText.innerHTML = PLACEHOLDER_HTML;
        inputCount.textContent = '0 字';
        outputCount.textContent = '0 字';
        inputCount.style.color = '';
        limitWarningShown = false;
        inputText.focus();
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }

        if (previous) {
            lastCleared = previous;
            showToast(IS_TOUCH ? '🧹 已清除' : `🧹 已清除 · 按 ${MOD_KEY}+Z 可復原`, false, 4000);
        }
    }

    function undoClear() {
        if (lastCleared === null) return;
        inputText.value = lastCleared;
        lastCleared = null;
        inputText.focus();
        convert();
        showToast('↩️ 已復原');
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
        if (isConverterReady && inputText.value.trim()) convert();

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
            addToHistory(inputText.value, text);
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

    function showToast(msg, success, duration = 2200) {
        clearTimeout(toastTimer);
        toast.textContent = msg;
        toast.classList.toggle('success', !!success);
        toast.classList.add('show');
        toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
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
            convert();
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

    // ── Expose to window for debugging ──────
    window.TtoS = {
        version: '1.2.1',
        getHistory,
        clearHistory,
        shortcuts
    };

})();
