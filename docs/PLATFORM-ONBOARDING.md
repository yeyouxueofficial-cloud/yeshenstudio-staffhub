# 多社群登入與工作台

## 目的

多社群登入是 Staff Hub 從單一 Discord 社群走向組織／社群隔離的第一個可用入口。舊版登入流程保留；新流程只在 `PLATFORM_TENANCY_ENABLED=true` 的環境啟用。

## 登入入口

指定社群登入：

```text
/auth/login?community=<community_id>
```

`community_id` 是平台內部社群識別碼，不是 Discord Guild ID。伺服器會先確認該社群及所屬組織均為 active，再建立一次性 OAuth state。

OAuth state：
- 使用高熵隨機值。
- 有效期 10 分鐘。
- 綁定目標 community ID。
- 回調時一次性刪除及消耗。
- 瀏覽器 state cookie 必須與回調 state 相符。

## Discord OAuth 權限

指定社群登入要求：

- `identify`
- `guilds.members.read`

回調會使用使用者 OAuth access token 呼叫：

```text
GET /api/v10/users/@me/guilds/{guild.id}/member
```

此流程核實目前登入者在指定社群的會員資料及角色 ID，不需要 Bot 程序在線。OAuth access token 只用於這次 Discord API 請求，不會寫入 D1、Cookie、瀏覽器儲存或應用程式日誌。

若 Discord 回傳非會員、待完成會員審核、缺少 scope、無效 token 或 API 暫時故障，登入流程一律拒絕或要求稍後重試，不會降級成未核實登入。

參考：
- [Discord OAuth2 Scopes](https://discord.com/developers/docs/topics/oauth2#shared-resources-oauth2-scopes)
- [Discord Get Current User Guild Member](https://discord.com/developers/docs/resources/user#get-current-user-guild-member)

## 會員與權限核實

成功取得 Discord 會員資料後，伺服器會：

1. 確認組織及社群仍為 active。
2. 確認 Discord 使用者已有該組織的 active membership。
3. 正規化並保存角色 ID 快照及核實時間。
4. 角色快照改變或會員狀態重新啟用時，遞增該會員的 permission version。
5. 只在社群角色映射中存在明確的 `staff.view` 授權時，建立／啟用 community staff 記錄。
6. 將角色同步啟用或撤銷寫入該社群的 staff history。

`rank`、`can_manage`、職稱或其他顯示欄位不會自行授予權限。所有新 API 必須以伺服器重新核實的 community context 及明確 permission grant 作授權依據。

## 工作台

登入成功後導向 `/platform.html`。工作台只使用平台租戶 API：

- `GET /api/platform/tenants`
- `POST /api/platform/tenant/select`
- `GET /api/platform/tenant/context`
- `GET /api/platform/community/staff`

社群切換會清除舊名冊並重新核實新社群的會員關係及權限。名冊不回傳 presence 或 `can_manage` 欄位。

## 尚未完成的部分

- 組織／社群邀請的建立、接受、撤銷 API。
- 首個組織 owner 的受控 bootstrap。
- 全部舊功能 API 的 tenant-aware 遷移。
- 每社群 staff roster 背景同步與租約。
- 完整的組織管理及邀請 UI。

在上述流程完成前，使用者必須已存在於 `organization_memberships`，才能通過指定社群登入。新流程不得在 production 啟用，直至所有相依遷移、邀請流程、UI、隔離測試及 Cloudflare 部署保護均完成。
