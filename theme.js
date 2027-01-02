/* ========================================
   繁簡轉換器 — 深色與淺色切換
   ========================================
   在 <head> 中同步執行，於畫面繪製前套用，避免開啟時閃一下另一種顏色。 */

(function () {
    'use strict';

    const KEY = 'ttos_theme'; // 'light' | 'dark'；沒有值表示跟隨系統
    const systemLight = window.matchMedia('(prefers-color-scheme: light)');
    const styles = document.getElementById('lightTheme');
    const themeColors = {
        light: document.getElementById('themeColorLight'),
        dark: document.getElementById('themeColorDark')
    };

    let choice = read();

    function read() {
        try {
            const saved = localStorage.getItem(KEY);
            return saved === 'light' || saved === 'dark' ? saved : null;
        } catch (e) {
            return null; // storage unavailable
        }
    }

    const current = () => choice || (systemLight.matches ? 'light' : 'dark');

    function apply() {
        const query = (theme) => {
            if (!choice) return `(prefers-color-scheme: ${theme})`;
            return choice === theme ? 'all' : 'not all';
        };
        styles.media = query('light');
        themeColors.light.media = query('light');
        themeColors.dark.media = query('dark');

        const button = document.getElementById('themeBtn');
        if (!button) return; // 頁面還在載入
        const isLight = current() === 'light';
        const label = isLight ? '切換為深色模式' : '切換為淺色模式';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.querySelector('.icon-sun').classList.toggle('is-hidden', isLight);
        button.querySelector('.icon-moon').classList.toggle('is-hidden', !isLight);
        button.hidden = false;
    }

    apply();

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('themeBtn').addEventListener('click', () => {
            const next = current() === 'light' ? 'dark' : 'light';
            // 選擇與系統相同時恢復跟隨系統，之後系統切換也會跟著變
            choice = (next === 'light') === systemLight.matches ? null : next;
            try {
                if (choice) localStorage.setItem(KEY, choice);
                else localStorage.removeItem(KEY);
            } catch (e) { /* 無法保存：只在這次有效 */ }
            apply();
        });
        apply();
    });

    systemLight.addEventListener('change', apply);
    window.addEventListener('storage', (e) => { // 其他分頁切換時同步
        if (e.key !== KEY && e.key !== null) return;
        choice = read();
        apply();
    });
})();
