# 繁簡轉換器 (Traditional Chinese to Simplified Chinese)

一個簡潔、美觀、高效的線上繁體中文轉簡體中文工具。

[![GitHub Pages](https://img.shields.io/badge/demo-online-brightgreen)](https://makodo123.github.io/Traditional-Chinese-to-Simplified-Chinese/)
[![測試](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/actions/workflows/test.yml/badge.svg)](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/actions/workflows/test.yml)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Version](https://img.shields.io/badge/version-1.3.1-informational)

## 🎯 線上體驗

**立即使用：** [https://makodo123.github.io/Traditional-Chinese-to-Simplified-Chinese/](https://makodo123.github.io/Traditional-Chinese-to-Simplified-Chinese/)

## ✨ 特色功能

- 🚀 **即時轉換** - 邊輸入邊轉換，不必按按鈕
- 🔁 **兩岸用詞轉換（可選）** - 一鍵切換「只轉字形」或「連同慣用詞一起轉」（軟體 → 软件）
- 📋 **一鍵複製** - 快速複製轉換結果到剪貼簿
- ↩️ **清除可復原** - 不小心清空了？按提示中的 **復原** 按鈕或 `Ctrl/⌘ + Z`，1 分鐘內可找回
- 💾 **自動保存** - 重新開啟頁面時，自動恢復 24 小時內的上次內容
- 🔒 **隱私保護** - 所有轉換都在瀏覽器本地完成，文字不會上傳
- 📱 **響應式設計** - 支援桌面與行動裝置
- ⌨️ **鍵盤快捷鍵** - 不用滑鼠也能完成轉換、清除、複製

## 📝 使用說明

1. 在左側（手機為上方）「繁體中文」區域輸入或貼上文字
2. 右側「简体中文」區域會**即時**顯示結果（也可以按中間的 **→** 按鈕或 `Ctrl + Enter` 手動轉換）
3. 需要大陸慣用詞時，開啟結果區右下角的 **兩岸用詞轉換** 開關
4. 點擊右上角的 **複製** 按鈕，將結果複製到剪貼簿

## 🔧 繁簡轉換

使用 [OpenCC](https://github.com/BYVoid/OpenCC) (Open Chinese Convert) 進行轉換：

- 台灣正體 → 大陸簡體（字形轉換，例如：頭髮 → 头发、後面 → 后面、瞭解 → 了解）
- 保留原文的換行與空白
- **兩岸用詞轉換**（可選，預設關閉）：同時把台灣慣用詞換成大陸用詞

| 原文 | 只轉字形（預設） | 開啟兩岸用詞轉換 |
|------|------------------|------------------|
| 軟體 | 软体 | 软件 |
| 網路 | 网路 | 网络 |
| 資訊 | 资讯 | 信息 |
| 滑鼠 | 滑鼠 | 鼠标 |
| 影片 | 影片 | 视频 |

> ⚠️ 用詞轉換可能改變原意（例如指電影的「影片」也會變成「视频」），請自行校對。開關狀態會記在瀏覽器中。

## ⌨️ 鍵盤快捷鍵

Mac 請將 `Ctrl` 換成 `⌘`（`Ctrl + K` 在 Mac 上保留系統原本的「刪到行尾」功能）。

| 快捷鍵 | 功能 |
|--------|------|
| `Ctrl + Enter` | 立即轉換 |
| `Ctrl + K` | 清除全部 |
| `Esc` | 清除全部（游標在輸入框時） |
| `Ctrl + Z` | 復原剛才的清除（1 分鐘內） |
| `Ctrl + C` | 焦點在結果區且未選取文字時，複製全部結果；有選取時只複製選取的部分 |
| `Ctrl + /` | 顯示快捷鍵說明 |

> 使用注音、倉頡、拼音等輸入法選字時，快捷鍵不會觸發，按 `Esc` 取消選字不會清空內容。

## 📏 字數限制

- 單次最多 **10,000 字**，超過 5,000 字時字數變黃、超過 8,000 字時變橙並提示、達到上限時變紅
- 換行與標點都計入字數；emoji 與部分罕用字會算 2 字以上
- 貼上超過上限的文字時，會自動截斷並告知有多少字未加入

## 🔒 隱私與安全

- **文字不會上傳**：轉換完全在瀏覽器內進行，沒有後端伺服器
- **本機保存**：上次的輸入與結果會存在瀏覽器的 localStorage，方便重新開啟時恢復；
  按「清除」或把文字刪光即刪除；超過 24 小時的內容會在下次開啟頁面時自動刪除
- **歷史記錄**：只在「複製」或「手動轉換」時記錄最近 10 筆（各保留前 100 字），按「清除」或把文字刪光時一併刪除。
  超過 24 小時的記錄會在下次開啟頁面時自動刪除，也可在瀏覽器主控台執行 `TtoS.clearHistory()` 立即清除
- **防竄改**：從 CDN 載入的 OpenCC 加上 [SRI 完整性驗證](https://developer.mozilla.org/docs/Web/Security/Subresource_Integrity)，
  檔案被竄改時瀏覽器會拒絕執行；頁面另設有 Content Security Policy
- **唯一的外部連線**是向 jsDelivr 下載 OpenCC，網址固定、與輸入內容無關。
  字型使用裝置內建的字型，因為網路字型會依畫面上的字分批下載，間接透露輸入了哪些字
- **避免瀏覽器處理內容**：輸入與結果標示為不翻譯，並停用雲端寫作建議（需瀏覽器支援）
- **被其他網站嵌入時**，不會顯示先前保存的內容
- 限制：同一個 GitHub 帳號下的 GitHub Pages 共用瀏覽器儲存空間，自行部署時若有疑慮請使用獨立網域

## 🛠️ 技術架構

- **HTML5 / CSS3** - 語義化標記、現代化樣式與動態背景
- **JavaScript** - 原生 JS，無框架、無建置步驟
- **OpenCC** - 開源中文轉換引擎（[opencc-js](https://github.com/nk2028/opencc-js) 1.4.2，`tw` / `twp` → `cn`）
- **字型** - 裝置內建的黑體（思源黑體、蘋方、微軟正黑體／雅黑體）

## 📦 本地部署

> 需要連網：OpenCC 由 CDN 載入。若轉換引擎載入失敗（例如網路被擋或廣告阻擋器攔截），頁面會顯示提示。

### 方法一：直接開啟

1. 下載本專案
2. 用瀏覽器直接開啟 `index.html`

### 方法二：HTTP 伺服器

```bash
# 使用 Python
python -m http.server 8000

# 使用 Node.js
npx http-server

# 使用 PHP
php -S localhost:8000
```

然後訪問 `http://localhost:8000`

### 部署到 GitHub Pages

本站由 `master` 分支直接發布，推送後約 1 分鐘自動更新，不需要建置步驟。

## 🧪 測試

網站本身不需要安裝套件；只有執行測試時才需要 Node.js 20 以上：

```bash
npm ci
npx playwright install
npm test
```

- 以 [Playwright](https://playwright.dev) 在 Chromium、Firefox、WebKit 與模擬的手機上執行，不依賴外部網路
- 只跑單一瀏覽器：`npm test -- --project=chromium`
- 推送或開 PR 時，GitHub Actions 會自動執行（`.github/workflows/test.yml`）
- 升級 OpenCC 時，`index.html` 的網址、`integrity` 與 CSP，以及 `package.json` 與 `tests/helpers.js` 的版本要一起更新，測試會檢查是否一致

## 📁 檔案結構

```
Traditional-Chinese-to-Simplified-Chinese/
├── index.html            # 主頁面
├── style.css             # 樣式表
├── script.js             # 轉換邏輯
├── tests/                # 自動測試
├── playwright.config.js  # 測試設定
├── package.json          # 測試用套件（網站本身不需要）
├── .github/workflows/    # CI 設定
├── README.md             # 說明文件
├── LICENSE               # MIT 授權條款
├── OPTIMIZATION.md       # v1.1 優化報告與實測效能數據
└── ENHANCEMENT_v1.2.md   # v1.2 增強功能說明
```

## 🌐 瀏覽器支援

- ✅ Chrome / Edge (最新版)
- ✅ Firefox (最新版)
- ✅ Safari (最新版)
- ✅ iOS Safari
- ✅ Android Chrome

## 📝 版本紀錄

- **v1.3.1** - 修正大量表意文字描述符（⿰⿱ 等）會讓頁面卡死；清除的內容 1 分鐘後無法找回，並加強隱私保護
- **v1.3.0** - 介面調整：標題精簡、突顯「複製」、手機與小筆電不必捲動、寬螢幕加寬、字級放大
- **v1.2.4** - 升級 OpenCC，修正「抬頭 → 擡头」等錯字並改善用詞轉換
- **v1.2.3** - 隱私與安全：改用內建字型、清除時一併刪除歷史、收緊 CSP、被嵌入時不顯示保存的內容
- **v1.2.2** - 修正內容遺失與殘留、注音輸入在字數上限時出錯、快捷鍵衝突；長文改在面板內捲動、手機可復原清除；字型伺服器連不上時不再整頁空白，並改善啟動速度、無障礙與閒置耗電
- **v1.2.1** - 結果保留換行、兩岸用詞轉換開關、清除可復原、引擎載入失敗提示、SRI 與 CSP、隱私改善
- **v1.2.0** - 更多快捷鍵、歷史記錄、三級字數提示
- **v1.1.0** - 快捷鍵、自動保存、字數限制、非同步載入轉換引擎
- **v1.0.0** - 初始版本

詳細內容見 [OPTIMIZATION.md](OPTIMIZATION.md) 與 [ENHANCEMENT_v1.2.md](ENHANCEMENT_v1.2.md)。

## 📄 授權

本專案採用 MIT 授權條款 - 詳見 [LICENSE](LICENSE) 文件

## 🙏 致謝

- [OpenCC](https://github.com/BYVoid/OpenCC) - 優秀的開源中文轉換工具
- [opencc-js](https://github.com/nk2028/opencc-js) - JavaScript 移植版本（MIT；內含的 OpenCC 字典資料採 Apache-2.0 授權）

## 🤝 貢獻

歡迎提交 Issue 或 Pull Request！

## 📧 聯絡

如有問題或建議，歡迎透過 [GitHub Issues](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/issues) 回報。

---

<p align="center">Made with ❤️ | 繁體中文 → 簡體中文</p>
