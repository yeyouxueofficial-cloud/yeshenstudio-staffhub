# 本機開發及測試設定

本文件說明如何在本機檢視、測試及執行 StaffHub。公開倉庫不包含任何正式環境憑證或正式資料。

## 需求

- Node.js 22.12.0 或以上版本
- npm（隨 Node.js 安裝）
- Git

## 取得程式碼

```bash
git clone https://github.com/yeyouxueofficial-cloud/yeshenstudio-staffhub.git
cd yeshenstudio-staffhub
npm ci
```

## 執行測試

```bash
npm test
```

測試使用合成資料及本機模擬服務；不需要連接正式 Discord 伺服器或正式 D1 資料庫。

## 啟動本機 Worker

```bash
npx wrangler dev
```

首次執行時，Wrangler 可能要求登入 Cloudflare。若只需執行單元及回歸測試，無須連接 Cloudflare 帳戶。

完整 OAuth、Discord 角色同步及資料庫功能需要獨立的開發環境設定。請使用自己的測試 Discord 應用程式、隔離的開發資料庫及專用憑證；不要複製正式環境憑證或把任何 secret 寫入 Git。

## 本機秘密資料

如本機 Worker 需要秘密環境變數，請依照 Wrangler 文件使用本機秘密檔（例如 `.dev.vars`）。確認該檔案已被 Git 忽略；只保存測試環境憑證，不要貼到 Issue、Pull Request 或公開討論。

## 資料庫與遷移安全

- 本機測試應使用 Wrangler 本機 D1 或獨立的測試資料庫。
- 不要對正式 D1 執行本機測試、重置、匯入或遷移。
- 新增 migration 時，先在隔離資料庫測試升級及回歸，再由獲授權的維護者按正式部署程序處理。
- 不要把測試資料、使用者名冊、Discord ID、Session、OAuth state 或備份檔提交至倉庫。

## Pull Request 建議檢查

提交前至少執行：

```bash
npm ci
npm test
```

請在 Pull Request 說明變更範圍、資料庫影響、權限影響及測試結果。不得以刪除或跳過失敗測試代替修復。

## 部署

正式 Worker 由倉庫的 Cloudflare Workers Builds 整合部署。一般貢獻者不應直接執行 `wrangler deploy`，亦不應在未經審核下執行正式 D1 migrations。正式部署及資料庫操作只由獲授權的維護者按已核准流程進行。
