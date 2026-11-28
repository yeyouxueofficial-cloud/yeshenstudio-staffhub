> 2026-11-28 補充：v0.4.118 為 Discord 身分組核實加入 8 秒網絡逾時，保留既有 15 分鐘成功核實期限及失權撤銷邏輯，並新增逾時訊號回歸測試；不涉及 D1 schema 或正式資料變更。

> 2026-11-28 補充：v0.4.117 修正並行 Discord 身分組刷新競爭造成的誤登出，並新增 API 並行回歸測試；不涉及 D1 schema 或正式資料變更。

> 2026-11-28 補充：全面檢查發現部分原始碼、設定及 Migration 內的歷史版本註記未隨整體回撥更新，已在 v0.4.115 將 wrangler.toml、src/permissions.js 及 migrations/ 內所有 Migration 檔案的歷史版本註記同步校正；Migration 檔名、Git 歷史及既有部署識別碼保持不變。

> 2026-11-28 補充：v0.4.116 同步修正日誌保存政策中的歷史版本標記及舊部署分支說明，並更新安全測試計畫的 Repository 路徑。

# StaffHub 版本序列審核與整體回撥紀錄

審核日期：2026-11-28

## 一、版本編號規則

網站最初建立時應由 `v0.0.x` 開始；早期誤由 `v0.1.x` 起算。因此本次將目前程式碼及正式文件中的所有版本系列之 minor（y）整體減一，patch（z）及各版本實際功能內容不變。

| 調整前 | 調整後 | 階段定位 |
|---|---|---|
| v0.1.x | **v0.0.x** | 初始網站、登入及基礎資料架構 |
| v0.2.x | **v0.1.x** | 六級權限架構及權限資料模型 |
| v0.3.x | **v0.2.x** | 核心業務流程、審核及 Discord 身分同步 |
| v0.4.x | **v0.3.x** | Session/OAuth 安全、審計、管理及營運系統 |
| v0.5.x | **v0.4.x** | 團隊任務、公告、行事曆、論壇等完整業務模組及後續改進 |

本次調整前的 `v0.5.113`、`v0.5.114` 已是將未達大型更新門檻的舊 `v0.6.0`、`v0.6.1` 降入 patch 序列後的現行版本；因此再按本次整體規則回撥，分別成為 **`v0.4.113`、`v0.4.114`**。目前不保留已被降級的 v0.5.x 大版本系列；下一次真正大型里程碑才會建立新的 `v0.5.0`。

## 二、各階段規模審核及歷史證據

| 調整後系列 | 歷史依據 | 大版本定位判定 |
|---|---|---|
| v0.0.x | 初始網站、Discord OAuth、Session、D1 基礎架構；歷史對話記錄曾提及 `168c6a0`（Configure D1 database）及 `v0.1-baseline` | 符合初始建站階段。惟舊 Tag 現時未能透過 GitHub 公開 API 重新解析，故不宣稱已核實正式 Release |
| v0.1.x | 舊倉庫 `feature/v0.2` 分支的 `migrations/0002_v02.sql`；包含六級職位權限、權限資料、審批／投票／建議資料模型及索引 | 通過：建立獨立權限架構及核心資料模型 |
| v0.2.x | 舊倉庫 `feature/v0.3` 分支的 `migrations/0003_role_refresh.sql`、`migrations/0004_v03_core.sql`；包含角色核實時間、貢獻審核歷史、建議／投票軟刪除及同步狀態 | 通過：建立重要業務工作流程及同步機制 |
| v0.3.x | 現行主線 README 原 v0.4.4–v0.4.37 歷史記錄，整體回撥後為 v0.3.4–v0.3.37；涉及 Session/OAuth、名冊同步、伺服器端權限、審計及安全監察 | 通過：形成安全、管理及營運核心系統 |
| v0.4.x | 現行主線 README 原 v0.5.x 大量記錄，整體回撥後為 v0.4.x；涉及團隊任務、公告中心、團隊行事曆、論壇、建議、投票、貢獻管理、分析及效能／安全改進 | 通過：多個完整業務模組及產品擴張階段 |

### Patch 編號完整度

目前 README 共整理出 **107 個不重複的版本標題**：

- `v0.3.x`：33 個標題，範圍為 `v0.3.4` 至 `v0.3.37`，其中 `v0.3.14` 沒有對應的 README 版本標題。
- `v0.4.x`：74 個標題，範圍為 `v0.4.1` 至 `v0.4.114`；未列出的 patch 包括 `v0.4.3`、`v0.4.18`、`v0.4.39–v0.4.43`、`v0.4.46–v0.4.55`、`v0.4.71–v0.4.80`、`v0.4.94` 及 `v0.4.101–v0.4.112`。
- `v0.0.x` 至 `v0.2.x` 的功能階段已可由歷史對話、舊分支及 migrations 交叉支持，但目前沒有足夠資料重建完整 patch 清單。

以上是 **README 可核實的變更紀錄缺口**，不等同於證明相關 patch 從未建立、合併或部署。不得自行補造版本標題；日後應以 Git commit、正式部署記錄及實際 Tag／Release 補證。

目前 GitHub Releases API 未返回正式 Release 物件；Tag 清單亦未能在本次連線中成功核實。因此本文件不把 README 標題或分支名稱當成正式 GitHub Release。

### 舊倉庫證據連結

- [舊版 feature/v0.2 權限遷移](https://github.com/yeyouxueofficial-cloud/yeshenjiao-staff-hub/blob/feature/v0.2/migrations/0002_v02.sql)
- [舊版 feature/v0.3 角色核實遷移](https://github.com/yeyouxueofficial-cloud/yeshenjiao-staff-hub/blob/feature/v0.3/migrations/0003_role_refresh.sql)
- [舊版 feature/v0.3 核心業務遷移](https://github.com/yeyouxueofficial-cloud/yeshenjiao-staff-hub/blob/feature/v0.3/migrations/0004_v03_core.sql)

上述舊分支名稱及遷移檔名稱保留原貌，因為它們是歷史 Git 物件路徑，不是目前對外顯示的產品版本號。其內容用於證明功能階段，不將分支名稱誤當成正式發布紀錄。

## 三、最新版本校正

| 調整前 | 調整後 | 內容 |
|---|---|---|
| v0.5.113 | **v0.4.113** | 個人工作總覽及工作台整合（原 v0.6.0，已先降為 patch） |
| v0.5.114 | **v0.4.114** | 導覽排序及網站指南命名調整（原 v0.6.1，已先降為 patch） |

目前正式程式碼版本應一致使用 `0.4.118`，包括 `package.json`、`package-lock.json`、`wrangler.toml` 的 `APP_VERSION`、主頁頁尾、私隱頁資產查詢參數及 README 最新變更紀錄。

## 四、版本治理規則

1. 只有新增完整業務模組、重要工作流程或廣泛架構里程碑，才遞增 minor（y）。
2. 單頁調整、既有模組整合、導覽、樣式、翻譯、效能、相容性及一般安全修補，只遞增 patch（z）。
3. 所有面向使用者的版本顯示、快取資產版本、套件版本及測試必須一致。
4. 每次正式發布記錄 commit SHA、CI 結果及 Cloudflare Worker Version ID；應逐步補齊 Git Tag 與 GitHub Release。
5. 不重寫 Git 歷史、不修改歷史 commit SHA、既有分支名稱、資料庫 migration 檔名或歷史 Cloudflare 部署識別碼。
6. 歷史證據不足時明確標示「未能核實」，不得將開發完成、合併、正式 Release 及實際部署混為一談。

本次只校正版本命名及相關文件／資產識別，不修改 D1 schema、正式資料、權限、OAuth、Session 或業務邏輯。
