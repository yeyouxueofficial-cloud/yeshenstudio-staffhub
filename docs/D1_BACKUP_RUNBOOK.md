# StaffHub D1 加密異地備份操作手冊

## 目前狀態

正式 D1 目前沒有可核實的自動私有異地備份。這套工作流程設計為每日 UTC+8 03:23（UTC 19:23） 匯出，先在隔離 SQLite 中驗證，再排除登入 Session 與 OAuth state，使用 age 公鑰加密，最後上傳至私有 Cloudflare R2。工作流程尚待 R2 Bucket 及憑證配置後才可啟用。

不使用 GitHub Actions Artifact 保存正式資料，避免公開 Repository 的 Artifact 權限造成個資外洩。

## 一次性配置

1. 在 Cloudflare Dashboard → R2 建立專用 Bucket，例如 staffhub-d1-backups。**請使用 Default jurisdiction（一般預設區域）**；目前工作流程使用標準 R2 S3 endpoint，未配置 EU／US／FedRAMP 等 jurisdiction-specific endpoint 或 `cf-r2-jurisdiction` header。若選用其他 jurisdiction，必須先同步修改及測試 S3 endpoint 和 Cloudflare R2 API header，否則備份應視為未支援。必須確認 **Public URL Access 為 Not allowed**，並且沒有啟用任何自訂公開網域；R2 的 `r2.dev` 公開 URL 與自訂網域是兩個獨立入口，兩者都必須保持停用。
2. 建立只可讀寫該 Bucket 的 R2 S3 API Token，保存 Access Key ID 及 Secret Access Key。
3. 建立獨立 Cloudflare API Token，授予 `Workers R2 Storage Metadata Read`，資源範圍只限備份 Bucket；此唯讀 Token 只用來檢查 `r2.dev` 及自訂網域公開狀態，不可授予 R2 寫入權限。
4. 建立專用 Cloudflare API Token，授予 D1 Write 權限並在 Cloudflare 允許的範圍內限制資源；D1 匯出即使只讀資料，也要求 D1 Write，因為匯出期間會鎖定資料庫。此 Token 只供備份工作流程使用，不與 Worker 部署或一般 Migration Token 共用。Cloudflare 已明確說明 D1 export 需要 D1 Write 權限：[D1 權限錯誤說明](https://developers.cloudflare.com/d1/observability/debug-d1/)。
5. 在可信任的離線裝置執行 age-keygen，將私鑰離線保存；只把對應的 age1... 公鑰加入 GitHub Secret。
6. 在 GitHub Repository → Settings → Secrets and variables → Actions 加入：

| Secret | 用途 |
|---|---|
| CLOUDFLARE_D1_BACKUP_TOKEN | 專供 D1 匯出的獨立 Token（Cloudflare 要求 D1 Write） |
| R2_ACCESS_KEY_ID | 指定 Bucket 的 R2 Access Key ID |
| R2_SECRET_ACCESS_KEY | 指定 Bucket 的 R2 Secret Access Key |
| D1_BACKUP_BUCKET | 專用私有 Bucket 名稱 |
| D1_BACKUP_AGE_RECIPIENT | age 公鑰；私鑰不可上傳 GitHub |
| CLOUDFLARE_R2_CONFIG_READ_TOKEN | 限定備份 Bucket 的 R2 Metadata Read Token，只讀取公開網域設定 |

7. PR 合併且六項 Secret 全部配置後，先保持 Repository → Settings → Secrets and variables → Actions → Variables 中的 `D1_BACKUP_SCHEDULE_ENABLED` 未設定或設為 `false`。在 GitHub → Actions → Encrypted D1 offsite backup → Run workflow 手動執行一次；手動執行只允許從 `main` 啟動，且不受排程開關阻擋。確認備份密文及 SHA-256 校驗物件已上傳、重新下載校驗成功，並完成解密後還原至獨立測試 D1 的演練。只有全部通過後，才建立 Repository Variable `D1_BACKUP_SCHEDULE_ENABLED=true`，正式啟用每日排程。手動執行同樣會匯出正式 D1，應選擇低流量時段。

## 備份及驗證流程

1. 先驗證 age 公鑰可正常加密，並以 R2 HeadBucket 檢查 Bucket 與憑證可用；兩項預檢通過後才匯出正式 D1 schema 及資料，並記錄匯出耗時。**HeadBucket 只驗證 S3 存取；工作流程另以獨立唯讀 Cloudflare API Token 查詢 `domains/managed` 及 `domains/custom`，若 `r2.dev` 啟用或任何自訂網域啟用公開存取，就會在匯出正式 D1 前失敗。**
2. Python SQLite 引擎在隔離記憶體資料庫還原匯出檔，檢查 integrity_check 及 foreign_key_check。
3. 移除 sessions 及 oauth_states，避免災難還原後復活舊登入或 OAuth state；並將 `staff_sync_state.lease_token` 及 `lease_expires_at` 清空，避免還原舊備份時復活過期同步租約。
4. 再次把清理後 SQL 還原至新的隔離 SQLite，核對資料表集合及完整性。
5. 將 SQL 與不含個資的備份摘要打包，以 age 公鑰加密。
6. 上傳加密檔及 SHA-256 校驗檔至私有 R2，確認兩個物件均存在，再下載密文副本並執行 SHA-256 比對，驗證遠端物件與本地加密檔一致。
7. 只有完成本機還原驗證、遠端密文校驗及上傳確認，工作流程才會成功；若加密公鑰或 R2 權限不正確，會在 D1 匯出前停止，避免不必要地鎖定正式資料庫。

Cloudflare 文件指出，D1 匯出期間會阻塞其他資料庫請求；因此排程放在低流量時段，並由原本 03:17 調整至 03:23（UTC 19:23），避開每刻鐘 :15 開始的名冊同步預設五分鐘租約，降低 D1 匯出與同步寫入重疊的風險；若同步仍在執行，應先延後備份而非強行同時操作。參考：[D1 匯出文件](https://developers.cloudflare.com/d1/best-practices/import-export-data/)。R2 使用 S3 API，憑證可限制到指定 Bucket；參考：[R2 S3 API](https://developers.cloudflare.com/r2/get-started/s3/)。

## 還原演練與保存

- 每月應在獨立測試 D1 執行一次實際匯入演練，核對資料表、筆數及應用程式核心讀取流程；不可直接覆蓋正式 D1。
- 還原前先核對 SHA-256，使用離線 age 私鑰解密；私鑰遺失即無法解密備份。
- 建議先配置 R2 90 日物件生命週期，但在完成還原演練及正式保存政策確認前，不執行自動刪除。
- 備份包含工作人員及業務紀錄，必須限制 R2 Token、GitHub Secret 及離線私鑰的存取人員。
- 目前流程不是不可變備份：R2 的 Bucket-scoped Object Read & Write 憑證仍可修改或刪除物件；SHA-256 檔案可偵測意外損壞，但不能單獨證明物件來源或防止同一憑證持有人同時替換備份及校驗檔。Cloudflare R2 S3 API 目前不支援 S3 Object Lock。必須把 R2 憑證視為高權限憑證，並保留離線私鑰及額外獨立副本；不可宣稱這套方案已具備不可變／防勒索保護。
- 此流程不替代 Cloudflare D1 Time Travel；Time Travel 用於近期時間點回復，R2 加密備份用於獨立異地保存。

## 獨立還原演練（只可還原至測試 D1）

每月選取一份備份，在獨立測試資料庫執行；**不可把以下命令的目標改成正式資料庫 `nightgod-staff-db`**。正式資料庫的緊急短期回復應先評估 D1 Time Travel，異地備份還原則先在隔離環境驗證。

1. 在可信任的管理裝置安裝 AWS CLI、age 及 Wrangler，並以環境變數或安全的本機憑證方式提供 R2 Access Key；不要把密鑰寫進 shell history、腳本或日誌。
2. 從私有 R2 找到同一備份的 `.tar.gz.age` 及 `.sha256` 物件，下載至權限受限的暫存目錄。
3. 先核對密文 SHA-256，再用離線 age 私鑰解密及解包：

```sh
sha256sum -c staffhub-d1-backup.tar.gz.age.sha256
age --decrypt --identity "$AGE_IDENTITY_FILE" \
  --output staffhub-d1-backup.tar.gz staffhub-d1-backup.tar.gz.age
tar -tzf staffhub-d1-backup.tar.gz
tar -xzf staffhub-d1-backup.tar.gz
```

4. 檢查 `backup-metadata.json` 的產生時間、來源 commit、資料表數目、資料列數目及完整性結果；確認備份不含 `sessions` 和 `oauth_states`。
5. 建立一個全新的隔離測試 D1，並把解密後的 SQL 匯入該測試資料庫：

```sh
npx wrangler d1 create staffhub-restore-drill
npx wrangler d1 execute staffhub-restore-drill --remote --file=staffhub-d1.sql
npx wrangler d1 execute staffhub-restore-drill --remote \
  --command="SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name;"
```

6. 核對關鍵業務表的資料列數、外鍵及應用程式讀取流程；確認 Session／OAuth state 表不存在。測試完成後，按 Cloudflare Dashboard 顯示的測試資料庫名稱確認並刪除該測試 D1；絕不可刪除或覆蓋正式 D1。
7. 記錄備份物件 key、SHA-256、metadata、還原耗時、核對結果及演練日期。私鑰仍離線保存；暫存目錄中的明文 SQL、解密 tar 及 metadata 應在確認演練記錄後安全清除。

`sqlite3.iterdump()` 會輸出 `BEGIN TRANSACTION`／`COMMIT` 包裝；備份整理腳本會移除這兩行，因為 Wrangler D1 匯入由 D1 自己管理交易，不能再巢狀啟動交易。整理後的 SQL 會在最前面加入 `PRAGMA defer_foreign_keys = ON`，讓外鍵子表先於主表建立／匯入時，仍可在整個匯入交易結束時統一檢查外鍵。

## Cloudflare D1 Time Travel

D1 Time Travel 是平台內建的短期時間點回復能力，無需另行啟用；Cloudflare 文件目前列明 Free 方案保留 7 日、Paid 方案保留 30 日。它適合處理近期誤刪或錯誤更新，但不能取代獨立、加密及可離線持有私鑰的 R2 備份。執行 Time Travel 還原前，必須先確認目標時間點、目前資料狀態及還原影響，並依 [Cloudflare D1 Time Travel 官方文件](https://developers.cloudflare.com/d1/reference/time-travel/) 操作。D1 匯出不支援 Virtual Tables；D1 SQL 匯入檔上限為 5 GiB，個別 SQL statement 亦有 100 KB 限制。新增 FTS／Virtual Table 或大型資料欄位前，必須先重新驗證備份及還原流程；參考 [D1 匯入／匯出限制](https://developers.cloudflare.com/d1/best-practices/import-export-data/)。

## 安全限制

目前不能宣稱自動備份已啟用。完成 Bucket、D1 Write 備份 Token、R2 Token 及 age 公鑰配置後，才可合併及啟用每日排程。工作流程不會把明文 SQL 或備份內容上傳至 GitHub Artifact。
