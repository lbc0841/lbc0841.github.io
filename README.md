# ICRACK

個人作品、筆記與生活紀錄。使用 Astro 靜態建置、Tailwind CSS 4 和 Three.js，部署至 GitHub Pages。

## 本機開發

建議使用 Node.js 22 與 npm。在專案根目錄執行下列指令。

```sh
npm ci
npm run dev
```

| 指令 | 用途 |
| --- | --- |
| `npm run build` | 建置到 dist，產生縮圖、分享圖與 Sitemap |
| `npm run preview` | 預覽上一次建置的結果 |
| `npm test` | 建置並驗證路由、站內連結、錨點、圖片及中繼資料 |
| `npm run test:browser` | 使用 Playwright 測試已建置的網站 |

瀏覽器測試另需 Playwright 和 Chromium。下列指令僅在本機安裝測試工具。

```sh
npm install --no-save playwright@1.56.1
npx playwright install chromium
npm test
npm run test:browser
```

測試使用本機 dist 回應網站請求，阻擋外部字型、頭像與網站連線。可設定環境變數 `BROWSER_CHANNEL=chrome` 使用已安裝的 Chrome，或設定 `VISUAL_CHECK=1` 將測試截圖寫入 .astro。

## 編輯內容

| 檔案 | 用途 |
| --- | --- |
| `src/data/site.ts` | 首頁章節、社群連結、精選內容與日期 |
| `src/data/articles.json` | 文章摘要和 HackMD 原文網址 |
| `src/data/projects.json` | 專案技術、設計動機、成果、Demo 和原始碼 |
| `src/data/artworks.json` | 依年份整理畫作，保留既有 slug 可維持分享連結 |
| `src/data/works.json` | 首頁作品分類入口 |
| `src/data/live.json` | Life 圖片與興趣描述 |
| `src/data/friends.json` | 好友名稱、頭像與連結 |
| `src/data/skill_tree.json` | 技能與工具清單 |

新增文章或專案時，使用唯一的 slug 與 YYYY-MM-DD 日期。靜態詳細頁和 Sitemap 會跟著資料更新。畫集和生活圖片放在 `src/assets/img/artworks` 或 `src/assets/img/live`，資料中的網址使用 `/img/分類/檔名.jpg`。Astro 產生 WebP 縮圖，原圖端點保留既有連結。

## 互動與部署

- 首頁共用同一份內容。切換至 3D 後，`src/scripts/view.ts` 動態載入 `terrain.js`，管理視角、章節與渲染生命週期。
- 3D 模式直接顯示可互動的頁面。左右拖曳、方向鍵或底部導覽可切換章節。鏡頭在 `public/threejs/model/terrain.obj` 中央水平旋轉。滾輪可停在任意角度，點擊章節名稱可對正頁面。頁面對正時，滾輪優先捲動內文，抵達邊界後才旋轉。點 EXPAND 放大閱讀，按 Esc 或 BACK TO INDEX 返回。
- 畫集使用原生 dialog。可用左右鍵或觸控滑動切換，用 Esc 關閉。作品網址格式為 `/works/artworks/#art-作品代號`。
- Pull request 會執行建置及測試。推送至 main 或手動執行工作流程後，通過檢查的 dist 才會上傳到 GitHub Pages。
