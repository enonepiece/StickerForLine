# LINE 貼圖轉換工具

> 免費線上批次轉換圖片為 LINE 貼圖格式，完全在瀏覽器本機處理，不上傳任何伺服器。

🔗 **線上使用**：[https://imageforline.pages.dev](https://imageforline.pages.dev)

---

## ✨ 功能特色

- **批次上傳**：拖曳或點選，支援 JPG / PNG / WEBP / GIF，可一次選取多張
- **符合 LINE 官方規格命名**：自動輸出 `01.png`、`02.png`、`main.png`、`tab.png`
- **智慧縮放**：等比填入（contain）或裁切填滿（cover）
- **留白邊距**：可調整 0–60 px（LINE 建議 ≥ 10 px）
- **背景控制**：透明 / 白色 / 自訂顏色
- **規格驗證**：即時顯示是否符合 1 MB 限制、偶數尺寸要求
- **一鍵 ZIP 下載**：自動命名打包，可直接上傳至 LINE Creators Market
- **完整套組生成**：一次輸出 `stickers/`、`main/`、`tab/` 三種規格資料夾

---

## 📋 LINE Creators Market 官方規格

| 類型 | 尺寸 | 檔名 |
|---|---|---|
| 靜態貼圖本體 | 最大 370 × 320 px | `01.png`、`02.png`… |
| 主圖 (Main) | 240 × 240 px | `main.png` |
| 標籤圖 (Tab) | 96 × 74 px | `tab.png` |
| 表情貼 (Emoji) | 180 × 180 px | `01.png`、`02.png`… |

- 格式：PNG（RGB，透明背景）
- 每張 ≤ 1 MB；ZIP 整包 ≤ 60 MB
- 尺寸必須為偶數
- 每組 8 / 16 / 24 / 32 / 40 張

---

## 🚀 使用方式

### 直接線上使用
前往 [線上版](https://imageforline.pages.dev)，無需安裝任何軟體。

### 本地執行
```bash
git clone https://github.com/你的帳號/imageForLine.git
cd imageForLine
# 用任何靜態伺服器開啟，例如：
npx serve .
# 或直接雙擊 index.html 在瀏覽器開啟
```

---

## 🔧 技術架構

- 純前端靜態網頁（HTML + CSS + JavaScript）
- 圖片處理：瀏覽器 Canvas API（完全本機，不上傳任何伺服器）
- 批次打包：[JSZip](https://stuk.github.io/jszip/) v3.10.1（本地版，離線可用）
- 部署：Cloudflare Pages（免費方案）

---

## 📂 檔案結構

```
imageForLine/
├── index.html      # 頁面結構
├── style.css       # 設計系統（深色玻璃擬態主題）
├── script.js       # 核心邏輯（Canvas API + JSZip）
├── jszip.min.js    # JSZip 函式庫（本地版）
└── README.md       # 本文件
```

---

## 📄 授權

本專案以 [MIT License](LICENSE) 開放原始碼，可自由使用、修改與再發布。

---

## 👨‍💻 作者

**Andrew Chen** — [LinkedIn](https://tw.linkedin.com/in/andrew-chen-a76900264)

---

## 🙏 致謝

- [LINE Creators Market](https://creator.line.me/) — 官方貼圖製作規範
- [JSZip](https://stuk.github.io/jszip/) — ZIP 打包函式庫
