# 繁簡轉換器

線上繁體、簡體中文雙向轉換工具：邊輸入邊轉換，可選擇連同兩岸慣用詞一起轉換，文字只在你的瀏覽器內處理，不會上傳。

[![測試](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/actions/workflows/test.yml/badge.svg)](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/actions/workflows/test.yml)
![Version](https://img.shields.io/badge/version-1.9.0-informational)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**立即使用：<https://makodo123.github.io/Traditional-Chinese-to-Simplified-Chinese/>**

<a href="https://makodo123.github.io/Traditional-Chinese-to-Simplified-Chinese/">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshot-light.png">
    <img src="docs/screenshot.png" alt="繁簡轉換器畫面：左側為繁體中文，右側為簡體中文，兩側都可以輸入">
  </picture>
</a>

> **In English:** a two-way Traditional/Simplified Chinese converter that runs entirely in your browser, with optional conversion between Taiwan and Mainland vocabulary. The interface is in Traditional Chinese.

## 特色

- **雙向即時轉換**：在繁體或簡體任一側輸入，另一側即時更新，保留原文的換行與空白
- **兩岸用詞轉換**：可選擇只轉字形，或連同慣用詞一起轉換（軟體 ⇄ 软件），兩個方向都適用
- **標點轉換**：引號可一起轉換（「」⇄ “”、『』⇄ ‘’）
- **用詞清單**：列出換掉了哪些詞，方便校對；換錯的詞可以設定不轉換或改成你要的詞
- **一鍵複製**，也可以全程使用鍵盤操作
- **自動保存**：24 小時內重新開啟，會恢復上次的內容
- **清除可復原**：1 分鐘內可按「復原」或 `Ctrl + Z` 找回
- **重視隱私**：沒有後端伺服器、沒有 cookie、沒有追蹤
- **深色與淺色模式**：預設跟隨系統設定，也可按右上角的按鈕切換
- 支援桌面、平板與手機，免安裝、免註冊

## 使用方式

1. 在「繁體中文」或「简体中文」欄位輸入文字，或按 **貼上**，另一側會即時顯示結果
2. 需要連同慣用詞一起轉換時，開啟 **兩岸用詞轉換**；需要轉換引號時，開啟面板下方的 **標點轉換**
3. 按結果那一側的 **複製**（以藍色標示）

轉換方向以最後輸入的那一側為準，中間的箭頭會指向結果。改在另一側輸入時，原本的文字會被新的結果取代，可按提示中的 **復原** 找回。

單次最多 10,000 字，換行與標點都計入，emoji 與部分罕用字會算 2 字以上。貼上超過上限的文字時會截斷，並告知有多少字未加入。

## 轉換說明

使用 [OpenCC](https://github.com/BYVoid/OpenCC) 在台灣正體與大陸簡體之間轉換。

### 繁體 → 簡體

| 原文 | 只轉字形（預設） | 開啟兩岸用詞轉換 |
|------|------------------|------------------|
| 頭髮、後面 | 头发、后面 | 头发、后面 |
| 軟體 | 软体 | 软件 |
| 網路 | 网路 | 网络 |
| 資訊 | 资讯 | 信息 |
| 滑鼠 | 滑鼠 | 鼠标 |
| 影片 | 影片 | 视频 |
| 介面 | 介面 | 界面 |

### 簡體 → 繁體

| 原文 | 只轉字形（預設） | 開啟兩岸用詞轉換 |
|------|------------------|------------------|
| 头发、后面 | 頭髮、後面 | 頭髮、後面 |
| 软件 | 軟件 | 軟體 |
| 网络 | 網絡 | 網路 |
| 信息 | 信息 | 資訊 |
| 文件夹 | 文件夾 | 資料夾 |

簡轉繁的字典較大（約 350 KB），第一次輸入簡體中文時才會下載。

### 標點轉換

預設關閉。開啟後，台灣的「」『』與大陸的 “”‘’ 會互相轉換，其餘標點兩岸相同，不受影響。簡轉繁時，英文裡的撇號與引號（don’t、He said “hello”）會維持原樣；直引號 `"` 無法分辨左右，不會轉換。

### 用詞清單與自訂詞彙

按面板下方的 **用詞清單**，會列出這段文字換掉的用詞與次數：

- **不轉換**：這個詞以後只轉字形，例如「程序」不再轉成「程式」
- **修改**：改成你要的詞
- 也可以直接新增，例如把「法律程序」設為維持原樣，或把「台湾」固定轉成「台灣」。同一位置以較長的詞優先

自訂詞彙會優先於內建字典，只轉字形時也適用，最多 200 筆。

### 注意事項

轉換結果可能需要校對：

- 用詞轉換可能改變原意，例如指電影的「影片」也會變成「视频」
- 部分字詞受字典限制，例如「甚麼」會轉成「甚么」，「妳」會維持原樣
- 簡體字常對應多個繁體字，簡轉繁較容易出錯，例如單獨的「程序」一律轉成「程式」，可用自訂詞彙修正
- 姓氏可能轉錯，例如「余先生」會變成「餘先生」，可用自訂詞彙修正

## 鍵盤快捷鍵

Mac 請將 `Ctrl` 換成 `⌘`。

| 快捷鍵 | 功能 |
|--------|------|
| `Ctrl + Enter` | 立即轉換 |
| `Ctrl + K` | 清除全部 |
| `Esc` | 清除全部（游標在輸入欄位時） |
| `Ctrl + Z` | 復原剛才的清除（1 分鐘內） |
| `Ctrl + C` | 複製全部結果（游標在結果那一側且未選取文字時） |
| `Ctrl + /` | 顯示快捷鍵說明 |

使用注音、倉頡、拼音等輸入法選字時不會觸發快捷鍵，按 `Esc` 取消選字不會清空內容。

## 隱私與安全

- **文字不會上傳**：唯一的外部連線是向 jsDelivr 下載 OpenCC 的兩個檔案，網址固定，與輸入內容無關
- **只保存在你的瀏覽器**：上次的內容，以及最近 10 筆「複製」或「手動轉換」的記錄（各保留前 100 字）。
  按「清除」或把文字刪光就會全部刪除；超過 24 小時的內容會在下次開啟頁面時刪除。
  另外會記住開關的設定與快捷鍵使用次數，不含任何文字
- **自訂詞彙**屬於設定，同樣只保存在你的瀏覽器，按「清除」不會刪除，可在用詞清單中刪除
- **不使用網路字型**：網路字型會依畫面上的字分批下載，間接透露輸入了哪些字
- **防竄改**：以 [SRI](https://developer.mozilla.org/docs/Web/Security/Subresource_Integrity) 驗證 OpenCC 檔案，並以 Content Security Policy 限制只能載入這些檔案
- **剪貼簿**：只在你按「貼上」時讀取，瀏覽器可能會先詢問是否允許
- **限制**：同一個 GitHub 帳號的 GitHub Pages 共用瀏覽器儲存空間，自行部署時若有疑慮，請使用獨立網域

## 瀏覽器支援

Chrome、Edge、Firefox、Safari 的最新版，包含 iOS 與 Android。每次更新都會在 Chromium、Firefox、WebKit 以及模擬的手機上自動測試。

## 開發

原生 HTML、CSS 與 JavaScript，沒有框架，也不需要建置。下載後直接用瀏覽器開啟 `index.html` 即可使用（需要連網下載 OpenCC）。

啟動本機伺服器與執行測試需要 Node.js 20 以上：

```bash
npm start                   # 開啟 http://127.0.0.1:8000
```

```bash
npm ci
npx playwright install
npm test                    # 只跑單一瀏覽器：npm test -- --project=chromium
```

### 檔案結構

```
├── index.html            # 主頁面
├── style.css             # 樣式（深色）
├── light.css             # 淺色模式的顏色
├── theme.js              # 深色與淺色切換
├── script.js             # 轉換與介面邏輯
├── words.js              # 用詞清單與自訂詞彙
├── phrases.js            # 對 OpenCC 用詞字典的調整
├── punctuation.js        # 標點轉換
├── tests/                # Playwright 自動測試與本機伺服器
├── docs/                 # README 用的圖片
├── playwright.config.js  # 測試設定
├── package.json          # 測試用套件（網站本身不需要）
├── .github/              # CI（推送與 PR 時自動測試）與 Dependabot 設定
├── OPTIMIZATION.md       # 變更日誌與實測效能數據
└── ENHANCEMENT_v1.2.md   # v1.2 功能說明
```

### 部署

網站由 GitHub Pages 從 `master` 分支發布，合併後約 1 分鐘自動更新。

### 升級套件

Dependabot 每月檢查測試工具與 GitHub Actions 的新版本，合併成一個 PR，測試通過後再手動合併。OpenCC 不在其中，需手動升級。

### 升級 OpenCC

目前使用 [opencc-js](https://github.com/nk2028/opencc-js) 1.4.2。升級時請一併更新，測試會檢查是否一致：

- `index.html` 的兩組引擎網址與 `integrity`，以及 CSP
- `package.json` 與 `tests/helpers.js` 的版本

`phrases.js` 排除了在日常句子裡會誤配的字典條目，`script.js` 則限制表意文字描述符（⿰⿱ 等）的處理量以免頁面卡死。升級後請確認 `tests/conversion.spec.js`、`tests/resilience.spec.js` 與 `tests/words.spec.js` 通過。

## 版本紀錄

- **v1.9.0** - 新增深色與淺色的切換按鈕
- **v1.8.0** - 大幅改善兩岸用詞轉換：日常用語不再被當成電腦用語（例如「核心價值 → 内核价值」）
- **v1.7.1** - 修正多個分頁互相覆蓋自訂詞彙，以及清除後用詞清單仍有殘留
- **v1.7.0** - 新增標點（引號）轉換與「貼上」按鈕
- **v1.6.0** - 新增用詞清單與自訂詞彙
- **v1.5.0** - 雙向轉換：可在簡體欄位輸入，轉換成繁體
- **v1.4.0** - 新增淺色模式，跟隨系統設定自動切換
- **v1.3.1** - 修正大量表意文字描述符會讓頁面卡死，加強隱私保護
- **v1.3.0** - 調整介面：標題精簡、突顯「複製」、手機與小筆電不必捲動
- **v1.2.4** - 升級 OpenCC，修正「抬頭 → 擡头」等錯字，改善用詞轉換
- **v1.2.3** - 改用內建字型、清除時一併刪除歷史、收緊 CSP，新增自動測試與 CI
- **v1.2.2** - 修正內容遺失與殘留、輸入法與快捷鍵問題，改善啟動速度與無障礙

更早的版本與詳細內容見 [OPTIMIZATION.md](OPTIMIZATION.md) 與 [ENHANCEMENT_v1.2.md](ENHANCEMENT_v1.2.md)。

## 貢獻

歡迎透過 [Issues](https://github.com/makodo123/Traditional-Chinese-to-Simplified-Chinese/issues) 回報問題或提出建議，也歡迎提交 Pull Request。

## 授權與致謝

本專案採用 [MIT 授權條款](LICENSE)。轉換功能來自：

- [OpenCC](https://github.com/BYVoid/OpenCC)：開源中文轉換工具，字典資料採 Apache-2.0 授權
- [opencc-js](https://github.com/nk2028/opencc-js)：OpenCC 的 JavaScript 版本，採 MIT 授權
