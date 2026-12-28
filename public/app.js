const $ = s => document.querySelector(s);

const UI_TRANSLATIONS = {"工作空間":{"zh-Hans":"工作空间","en":"Workspace"},"網站指南":{"zh-Hans":"网站指南","en":"Website guide"},"總覽":{"zh-Hans":"总览","en":"Overview"},"工作人員列表":{"zh-Hans":"工作人员列表","en":"Staff"},"團隊管理":{"zh-Hans":"团队管理","en":"Team management"},"貢獻紀錄":{"zh-Hans":"贡献记录","en":"Contribution records"},"社群中心":{"zh-Hans":"社群中心","en":"Community"},"交流論壇":{"zh-Hans":"交流论坛","en":"Forum"},"建議中心":{"zh-Hans":"建议中心","en":"Suggestions"},"投票中心":{"zh-Hans":"投票中心","en":"Polls"},"營運管理":{"zh-Hans":"运营管理","en":"Operations"},"伺服器分析":{"zh-Hans":"服务器分析","en":"Server analytics"},"權限管理":{"zh-Hans":"权限管理","en":"Permissions"},"後台日誌":{"zh-Hans":"后台日志","en":"System logs"},"登入工作階段":{"zh-Hans":"登录会话","en":"Sessions"},"權限模擬器":{"zh-Hans":"权限模拟器","en":"Permission simulator"},"管理總覽":{"zh-Hans":"管理总览","en":"Dashboard"},"歡迎回來，":{"zh-Hans":"欢迎回来，","en":"Welcome back, "},"夜神教伺服器後台":{"zh-Hans":"夜神教服务器后台","en":"NightGod Staff Hub"},"帳號":{"zh-Hans":"账号","en":"Account"},"帳號名稱":{"zh-Hans":"账号名称","en":"Account name"},"Discord ID":{"zh-Hans":"Discord ID","en":"Discord ID"},"目前身分":{"zh-Hans":"当前身份","en":"Current role"},"主題":{"zh-Hans":"主题","en":"Theme"},"深色":{"zh-Hans":"深色","en":"Dark"},"淺色":{"zh-Hans":"浅色","en":"Light"},"語言":{"zh-Hans":"语言","en":"Language"},"繁體中文":{"zh-Hans":"繁体中文","en":"Traditional Chinese"},"簡體中文":{"zh-Hans":"简体中文","en":"Simplified Chinese"},"英文":{"zh-Hans":"英语","en":"English"},"登出":{"zh-Hans":"退出登录","en":"Log out"},"正在安全登出…":{"zh-Hans":"正在安全退出…","en":"Signing out securely…"},"登出失敗：":{"zh-Hans":"退出登录失败：","en":"Sign-out failed: "},"已連線至夜神教工作空間":{"zh-Hans":"已连接至夜神教工作空间","en":"Connected to NightGod workspace"},"按 Discord 身分組設定的職級排序":{"zh-Hans":"按 Discord 身份组设定的职级排序","en":"Ranked by Discord roles"},"手動同步 Discord":{"zh-Hans":"手动同步 Discord","en":"Sync Discord"},"排序及身分組篩選":{"zh-Hans":"排序及身份组筛选","en":"Sort and role filters"},"排序依據":{"zh-Hans":"排序依据","en":"Sort by"},"權限／職級":{"zh-Hans":"权限／职级","en":"Permission / rank"},"貢獻值":{"zh-Hans":"贡献值","en":"Contribution points"},"排序方向":{"zh-Hans":"排序方向","en":"Sort order"},"由高至低":{"zh-Hans":"从高到低","en":"Descending"},"由低至高":{"zh-Hans":"从低到高","en":"Ascending"},"身分組":{"zh-Hans":"身份组","en":"Roles"},"清除選擇":{"zh-Hans":"清除选择","en":"Clear selection"},"可同時選擇多個身分組；不選擇任何身分組時，顯示全部工作人員。":{"zh-Hans":"可同时选择多个身份组；不选择任何身份组时，显示全部工作人员。","en":"Select multiple roles; leave all unselected to show everyone."},"新增貢獻紀錄":{"zh-Hans":"新增贡献记录","en":"Add contribution"},"請選擇類別":{"zh-Hans":"请选择类别","en":"Choose a category"},"開發工作":{"zh-Hans":"开发工作","en":"Development"},"行政管理":{"zh-Hans":"行政管理","en":"Administration"},"社群管理":{"zh-Hans":"社群管理","en":"Community management"},"活動策劃":{"zh-Hans":"活动策划","en":"Event planning"},"活動執行":{"zh-Hans":"活动执行","en":"Event operations"},"技術支援":{"zh-Hans":"技术支持","en":"Technical support"},"宣傳推廣":{"zh-Hans":"宣传推广","en":"Promotion"},"培訓及支援":{"zh-Hans":"培训及支持","en":"Training and support"},"其他":{"zh-Hans":"其他","en":"Other"},"其他類別":{"zh-Hans":"其他类别","en":"Other category"},"請輸入類別":{"zh-Hans":"请输入类别","en":"Enter category"},"工作內容":{"zh-Hans":"工作内容","en":"Work description"},"描述具體貢獻":{"zh-Hans":"描述具体贡献","en":"Describe the contribution"},"分數（-100 至 100，不可為 0）":{"zh-Hans":"分数（-100 至 100，不可为 0）","en":"Points (-100 to 100, cannot be 0)"},"保存紀錄":{"zh-Hans":"保存记录","en":"Save record"},"搜尋及篩選":{"zh-Hans":"搜索及筛选","en":"Search and filters"},"關鍵字（編號、工作人員、Discord ID、類別或內容）":{"zh-Hans":"关键词（编号、工作人员、Discord ID、类别或内容）","en":"Keyword (ID, staff, Discord ID, category or content)"},"輸入關鍵字，停止輸入後自動搜尋":{"zh-Hans":"输入关键词，停止输入后自动搜索","en":"Type to search automatically"},"紀錄狀態":{"zh-Hans":"记录状态","en":"Record status"},"全部狀態":{"zh-Hans":"全部状态","en":"All statuses"},"有效紀錄":{"zh-Hans":"有效记录","en":"Active"},"已回退":{"zh-Hans":"已退回","en":"Returned"},"貢獻類別":{"zh-Hans":"贡献类别","en":"Contribution category"},"全部類別":{"zh-Hans":"全部类别","en":"All categories"},"套用搜尋及篩選":{"zh-Hans":"应用搜索及筛选","en":"Apply filters"},"清除條件":{"zh-Hans":"清除条件","en":"Clear filters"},"上一頁":{"zh-Hans":"上一页","en":"Previous"},"下一頁":{"zh-Hans":"下一页","en":"Next"},"提交新建議":{"zh-Hans":"提交新建议","en":"Submit suggestion"},"建議標題":{"zh-Hans":"建议标题","en":"Suggestion title"},"簡潔描述你的建議":{"zh-Hans":"简洁描述你的建议","en":"Summarize your suggestion"},"詳細內容":{"zh-Hans":"详细内容","en":"Details"},"說明建議內容、原因及預期效果":{"zh-Hans":"说明建议内容、原因及预期效果","en":"Explain the idea, rationale and expected outcome"},"提交建議":{"zh-Hans":"提交建议","en":"Submit suggestion"},"處理狀態":{"zh-Hans":"处理状态","en":"Status"},"等待審批":{"zh-Hans":"等待审批","en":"Pending"},"已批准":{"zh-Hans":"已批准","en":"Approved"},"已拒絕":{"zh-Hans":"已拒绝","en":"Rejected"},"要求修改":{"zh-Hans":"要求修改","en":"Revision requested"},"建立新投票":{"zh-Hans":"创建新投票","en":"Create poll"},"投票標題":{"zh-Hans":"投票标题","en":"Poll title"},"輸入投票標題":{"zh-Hans":"输入投票标题","en":"Enter poll title"},"投票說明":{"zh-Hans":"投票说明","en":"Poll description"},"投票選項（每行一個，最少兩個，最多十個）":{"zh-Hans":"投票选项（每行一个，最少两个，最多十个）","en":"Options (one per line, 2–10)"},"開始時間（UTC+8，可留空）":{"zh-Hans":"开始时间（UTC+8，可留空）","en":"Start time (UTC+8, optional)"},"結束時間（UTC+8，可留空）":{"zh-Hans":"结束时间（UTC+8，可留空）","en":"End time (UTC+8, optional)"},"建立投票草稿":{"zh-Hans":"创建投票草稿","en":"Create poll draft"},"投票狀態":{"zh-Hans":"投票状态","en":"Poll status"},"草稿":{"zh-Hans":"草稿","en":"Draft"},"進行中":{"zh-Hans":"进行中","en":"Open"},"已結束":{"zh-Hans":"已结束","en":"Closed"},"已取消":{"zh-Hans":"已取消","en":"Cancelled"},"每 15 秒增量更新":{"zh-Hans":"每 15 秒增量更新","en":"Incremental refresh every 15 seconds"},"重新整理":{"zh-Hans":"重新整理","en":"Refresh"},"搜尋訊息":{"zh-Hans":"搜索消息","en":"Search messages"},"排列方式":{"zh-Hans":"排列方式","en":"Sort"},"由舊至新":{"zh-Hans":"从旧到新","en":"Oldest first"},"由新至舊":{"zh-Hans":"从新到旧","en":"Newest first"},"跳至最新":{"zh-Hans":"跳至最新","en":"Jump to latest"},"發表新訊息":{"zh-Hans":"发表新消息","en":"New message"},"與團隊分享消息、提出問題或協調工作":{"zh-Hans":"与团队分享消息、提出问题或协调工作","en":"Share updates, ask questions or coordinate work"},"發送訊息":{"zh-Hans":"发送消息","en":"Send message"},"輸入訊息… 支援多行文字":{"zh-Hans":"输入消息… 支持多行文本","en":"Write a message… multiline supported"},"快速入門":{"zh-Hans":"快速入门","en":"Getting started"},"工作人員使用指南":{"zh-Hans":"工作人员使用指南","en":"Staff handbook"},"工作人員網站使用指引":{"zh-Hans":"工作人员网站使用指引","en":"Staff hub guide"},"開始前請留意":{"zh-Hans":"开始前请留意","en":"Before you begin"},"網站使用 Discord 帳戶登入；可使用的功能由伺服器實際授予的權限決定。教學中的按鈕可能因權限不同而不會出現在你的畫面。":{"zh-Hans":"网站使用 Discord 账户登录；可使用的功能由服务器实际授予的权限决定。教程中的按钮可能因权限不同而不会出现在你的画面。","en":"Sign in with Discord. Available features depend on your server permissions; some controls may not appear for every role."},"切換至淺色":{"zh-Hans":"切换至浅色","en":"Switch to light"},"切換至深色":{"zh-Hans":"切换至深色","en":"Switch to dark"},"沒有查看論壇的權限":{"zh-Hans":"没有查看论坛的权限","en":"You do not have permission to view the forum"},"正在確認登入狀態":{"zh-Hans":"正在确认登录状态","en":"Checking sign-in status"},"請稍候，正在安全地驗證工作階段…":{"zh-Hans":"请稍候，正在安全地验证会话…","en":"Please wait while your session is verified…"},"重新連線":{"zh-Hans":"重新连接","en":"Reconnect"},"使用 Discord 登入":{"zh-Hans":"使用 Discord 登录","en":"Sign in with Discord"},"僅限已獲授權的夜神教工作人員使用。":{"zh-Hans":"仅限已获授权的夜神教工作人员使用。","en":"Only authorized NightGod staff may use this site."},"閱讀個人資料及私隱聲明":{"zh-Hans":"阅读个人资料及隐私声明","en":"Read the privacy notice"},"通知中心":{"zh-Hans":"通知中心","en":"Notifications"},"你收到一項新任務":{"zh-Hans":"你收到一项新任务","en":"You have been assigned a task"},"你負責的任務有更新":{"zh-Hans":"你负责的任务有更新","en":"A task you follow was updated"},"全部標記已讀":{"zh-Hans":"全部标记已读","en":"Mark all as read"},"載入通知中…":{"zh-Hans":"正在加载通知…","en":"Loading notifications…"},"目前沒有通知。":{"zh-Hans":"目前没有通知。","en":"You have no notifications."},"未讀":{"zh-Hans":"未读","en":"Unread"},"已讀":{"zh-Hans":"已读","en":"Read"},"標記已讀":{"zh-Hans":"标记已读","en":"Mark as read"},"通知已更新。":{"zh-Hans":"通知已更新。","en":"Notifications updated."},"全部通知已標記為已讀。":{"zh-Hans":"全部通知已标记为已读。","en":"All notifications marked as read."},"任務指派":{"zh-Hans":"任务指派","en":"Task assigned"},"任務進度更新":{"zh-Hans":"任务进度更新","en":"Task status updated"},"開啟相關任務":{"zh-Hans":"打开相关任务","en":"Open related task"},"任務指派及進度變更會送達你的個人通知。":{"zh-Hans":"任务指派及进度变更会送达你的个人通知。","en":"Task assignments and status changes will appear in your personal notifications."},"有新公告發布":{"zh-Hans":"有新公告发布","en":"A new announcement was published"},"新增團隊行事曆活動":{"zh-Hans":"新增团队日历活动","en":"A new team calendar event was created"},"公告":{"zh-Hans":"公告","en":"Announcement"},"行事曆活動":{"zh-Hans":"日历活动","en":"Calendar event"},"任務指派、進度變更、公告及行事曆活動會送達你的個人通知。":{"zh-Hans":"任务指派、进度变更、公告及日历活动会发送到你的个人通知。","en":"Task assignments, status changes, announcements and calendar events appear in your personal notifications."},"全站搜尋":{"zh-Hans":"全站搜索","en":"Search all"},"輸入至少兩個字元，搜尋任務、公告及行事曆…":{"zh-Hans":"输入至少两个字符，搜索任务、公告及日历…","en":"Enter at least two characters to search tasks, announcements and calendar…"},"輸入關鍵字即可搜尋你有權查看的內容。":{"zh-Hans":"输入关键词即可搜索你有权查看的内容。","en":"Search content you have permission to view."},"請輸入至少兩個字元。":{"zh-Hans":"请输入至少两个字符。","en":"Enter at least two characters."},"正在搜尋…":{"zh-Hans":"正在搜索…","en":"Searching…"},"找不到符合的內容。":{"zh-Hans":"找不到匹配的内容。","en":"No matching results."},"任務":{"zh-Hans":"任务","en":"Task"},"行事曆":{"zh-Hans":"日历","en":"Calendar"},"Ctrl K":{"zh-Hans":"Ctrl K","en":"Ctrl K"},"WORKSPACE SEARCH":{"zh-Hans":"工作空间搜索","en":"Workspace Search"},"搜尋任務、公告及行事曆":{"zh-Hans":"搜索任务、公告及日历","en":"Search tasks, announcements and calendar"},"關閉搜尋":{"zh-Hans":"关闭搜索","en":"Close search"}};
Object.assign(UI_TRANSLATIONS, {
  "團隊討論空間 · 每 15 秒增量更新": {"zh-Hans":"团队讨论空间 · 每 15 秒增量更新","en":"Team discussion space · incremental updates every 15 seconds"},
  "搜尋訊息": {"zh-Hans":"搜索消息","en":"Search messages"},
  "搜尋訊息內容或發言者…": {"zh-Hans":"搜索消息内容或发言者…","en":"Search message content or author…"},
  "排列方式": {"zh-Hans":"排序方式","en":"Sort"},
  "由舊至新": {"zh-Hans":"由旧至新","en":"Oldest first"},
  "由新至舊": {"zh-Hans":"由新至旧","en":"Newest first"},
  "跳至最新": {"zh-Hans":"跳至最新","en":"Jump to latest"},
  "載入論壇訊息中…": {"zh-Hans":"正在加载论坛消息…","en":"Loading forum messages…"},
  "論壇目前還沒有訊息，發送第一則訊息吧。": {"zh-Hans":"论坛目前还没有消息，发送第一条消息吧。","en":"There are no forum messages yet. Start the conversation."},
  "發表新訊息": {"zh-Hans":"发表新消息","en":"Post a message"},
  "與團隊分享消息、提出問題或協調工作": {"zh-Hans":"与团队分享消息、提出问题或协调工作","en":"Share updates, ask questions, or coordinate with the team"},
  "目前沒有建議紀錄": {"zh-Hans":"目前没有建议记录","en":"No suggestions found"},
  "查看審核及修改歷史": {"zh-Hans":"查看审核及修改历史","en":"View review and edit history"},
  "正在載入審核及修改歷史……": {"zh-Hans":"正在加载审核及修改历史……","en":"Loading review and edit history…"},
  "尚未有審核或修改歷史": {"zh-Hans":"尚无审核或修改历史","en":"No review or edit history yet"},
  "載入歷史失敗，請重試。": {"zh-Hans":"加载历史失败，请重试。","en":"Failed to load history. Please try again."},
  "查看審批歷史": {"zh-Hans":"查看审批历史","en":"View review history"},
  "刪除建議": {"zh-Hans":"删除建议","en":"Delete suggestion"},
  "審批決定": {"zh-Hans":"审批决定","en":"Review decision"},
  "審批意見": {"zh-Hans":"审批意见","en":"Review comment"},
  "填寫審批意見": {"zh-Hans":"填写审批意见","en":"Enter a review comment"},
  "提交審批": {"zh-Hans":"提交审批","en":"Submit review"},
  "修改並重新提交": {"zh-Hans":"修改并重新提交","en":"Revise and resubmit"},
  "新標題": {"zh-Hans":"新标题","en":"New title"},
  "修改內容": {"zh-Hans":"修改内容","en":"Revised content"},
  "重新提交": {"zh-Hans":"重新提交","en":"Resubmit"},
  "建立議案、參與投票及查看票數": {"zh-Hans":"创建议案、参与投票及查看票数","en":"Create polls, vote, and view results"},
  "目前沒有投票項目": {"zh-Hans":"目前没有投票项目","en":"No polls available"},
  "查看詳情及結果": {"zh-Hans":"查看详情及结果","en":"View details and results"},
  "刪除投票": {"zh-Hans":"删除投票","en":"Delete poll"},
  "開放投票": {"zh-Hans":"开放投票","en":"Open poll"},
  "取消草稿": {"zh-Hans":"取消草稿","en":"Cancel draft"},
  "結束投票": {"zh-Hans":"结束投票","en":"Close poll"},
  "取消投票": {"zh-Hans":"取消投票","en":"Cancel poll"},
  "投票選項及結果": {"zh-Hans":"投票选项及结果","en":"Poll options and results"},
  "你的選擇": {"zh-Hans":"你的选择","en":"Your choice"},
  "載入審批歷史中…": {"zh-Hans":"正在加载审批历史…","en":"Loading review history…"},
"統一管理工作人員名冊、貢獻紀錄與團隊事務。":["统一管理工作人员名册、贡献记录与团队事务。","Manage the staff roster, contribution records and team operations."],"正在安全地恢復工作區…":["正在安全地恢复工作区…","Securely restoring your workspace…"],"名冊同步狀態載入中…":["名册同步状态加载中…","Loading roster sync status…"],"工作人員":["工作人员","Staff member"],"貢獻紀錄（按時間由新至舊）":["贡献记录（按时间从新到旧）","Contribution records (newest first)"],"0 人":["0 人","0 staff"],"0 項":["0 项","0 items"],"工作內容":["工作内容","Work description"],"分數（-100 至 100，不可為 0）":["分数（-100 至 100，不可为 0）","Points (-100 to 100; zero is not allowed)"],"提交意見、跟進審批及查看處理紀錄":["提交意见、跟进审批及查看处理记录","Submit ideas, track reviews and view decisions"],"建立議案、參與投票及查看票數":["创建议案、参与投票及查看票数","Create proposals, vote and view results"],"供工作人員交流資訊、提出問題及協調工作。":["供工作人员交流信息、提出问题及协调工作。","A place for staff to share information, ask questions and coordinate."],"請保持尊重；不要張貼密碼、登入憑證或不必要的個人資料。":["请保持尊重；不要张贴密码、登录凭证或不必要的个人资料。","Be respectful. Never post passwords, login credentials or unnecessary personal data."],"由登入、日常操作到管理工具，按步驟了解工作人員網站。遇到不熟悉的設定時，先閱讀相關章節，再向負責人查詢。":["从登录、日常操作到管理工具，按步骤了解工作人员网站。遇到不熟悉的设置时，先阅读相关章节，再向负责人查询。","Learn the staff hub step by step, from signing in and daily tasks to administration. Read the relevant section first if a setting is unfamiliar."],"跳轉至文檔內章節":["跳转至文档内章节","Jump to a section"],"安全及私隱":["安全及隐私","Security and privacy"],"常見問題":["常见问题","FAQ"],"1. 快速入門及基本操作":["1. 快速入门及基本操作","1. Getting started and basics"],"第一次使用網站？按以下次序完成登入及熟悉介面。":["第一次使用网站？按以下顺序完成登录并熟悉界面。","New here? Follow these steps to sign in and learn the interface."],"登入：":["登录：","Sign in:"],"在網站首頁按「使用 Discord 登入」，前往 Discord 完成授權，再返回工作人員後台。":["在网站首页点击“使用 Discord 登录”，前往 Discord 完成授权，再返回工作人员后台。","Select “Sign in with Discord” on the home page, authorize access on Discord, then return to the staff hub."],"確認身分：":["确认身份：","Verify your identity:"],"系統會核實 Discord 帳戶及伺服器工作人員身分。若未獲授權，請聯絡負責人。":["系统会核实 Discord 账户及服务器工作人员身份。若未获授权，请联系负责人。","The system verifies your Discord account and staff membership. Contact an administrator if you are not authorized."],"開啟導覽：":["打开导航：","Open navigation:"],"按左上角「☰」打開側邊選單，再選擇需要的功能頁面。":["点击左上角“☰”打开侧边菜单，再选择所需功能页面。","Tap “☰” in the upper-left corner to open the navigation drawer, then choose a page."],"切換主題：":["切换主题：","Change the theme:"],"使用頁首按鈕切換深色／淺色；設定亦會同步至個人資料及私隱聲明頁。":["使用账户选单切换深色／浅色主题；设置也会同步至个人资料及隐私声明页面。","Use the account menu to switch between dark and light themes. The preference is also used on the privacy notice page."],"返回上次頁面：":["返回上次页面：","Return to the previous page:"],"重新整理後網站會嘗試恢復上次瀏覽頁面，但仍會重新核實登入狀態。":["刷新后网站会尝试恢复上次浏览页面，但仍会重新核实登录状态。","After a refresh, the site attempts to restore your last page but always re-verifies your session."],"手機使用提示":["手机使用提示","Mobile tip"],"按左上角選單開啟導覽；選擇頁面後選單會自動收起。":["点击左上角菜单打开导航；选择页面后菜单会自动收起。","Open navigation from the upper-left menu. The drawer closes after you select a page."],"2. 工作人員列表":["2. 工作人员列表","2. Staff roster"],"查看團隊成員、職級標籤、貢獻分數及在線狀態。":["查看团队成员、职级标签、贡献分数及在线状态。","View team members, rank labels, contribution points and presence."],"從側邊選單開啟「工作人員列表」。列表按 Discord 身分組設定的職級排序。":["从侧边菜单打开“工作人员列表”。列表按 Discord 身份组设定的职级排序。","Open “Staff” from the navigation drawer. Members are ordered by the rank configured for their Discord roles."],"名稱旁只顯示已配置身分組中的最高職級標籤；這只影響顯示，不代表其他身分組或權限被移除。淺色主題會加強淺色角色標籤的邊框對比，方便辨認。":["名称旁只显示已配置身份组中的最高职级标签；这只影响显示，不代表其他身份组或权限被移除。浅色主题会加强浅色角色标签的边框对比，方便辨认。","Only the highest configured role label appears beside a name. This affects display only; other roles and permissions remain unchanged. Light mode increases border contrast for pale role labels."],"展開「排序及身分組篩選」，可按「權限／職級」或「貢獻值」排序，並切換排序方向。":["展开“排序及身份组筛选”，可按“权限／职级”或“贡献值”排序，并切换排序方向。","Expand “Sort and role filters” to sort by permission/rank or contribution points, and change the sort direction."],"可同時選取多個身分組；沒有選取任何身分組時會顯示全部工作人員。按「清除選擇」可重設篩選。":["可同时选择多个身份组；没有选择任何身份组时会显示全部工作人员。点击“清除选择”可重置筛选。","Select multiple roles at once. With no roles selected, all staff are shown. Use “Clear selection” to reset."],"名冊顯示最近一次成功同步的資料。如有「手動同步 Discord」按鈕，可按下更新。":["名册显示最近一次成功同步的数据。如有“手动同步 Discord”按钮，可点击更新。","The roster shows the latest successfully synchronized data. If available, select “Sync Discord” to update it."],"資料提示":["数据提示","Data note"],"在線狀態及名冊資料可能受 Discord 同步時間影響；如發現成員資料不一致，請向負責人報告。":["在线状态及名册数据可能受 Discord 同步时间影响；如发现成员数据不一致，请向负责人报告。","Presence and roster data depend on Discord sync timing. Report inconsistencies to an administrator."],"3. 貢獻紀錄":["3. 贡献记录","3. Contribution records"],"登記工作成果、查看分數及追蹤審核結果。提交前請確保內容具體、可核實。":["登记工作成果、查看分数及跟踪审核结果。提交前请确保内容具体、可核实。","Record work, review points and track decisions. Ensure every submission is specific and verifiable."],"新增紀錄":["新增记录","Add a record"],"開啟「貢獻紀錄」，展開「新增貢獻紀錄」。若看不到表單，代表帳戶未獲新增權限。":["打开“贡献记录”，展开“新增贡献记录”。若看不到表单，代表账户未获新增权限。","Open “Contribution records” and expand “Add contribution”. If the form is unavailable, your account lacks the required permission."],"選擇工作人員及類別。現有類別為：開發工作、行政管理、社群管理、活動策劃、活動執行、技術支援、宣傳推廣、培訓工作及其他。":["选择工作人员及类别。现有类别为：开发工作、行政管理、社群管理、活动策划、活动执行、技术支持、宣传推广、培训及支持、其他。","Choose a staff member and category. Categories include development, administration, community management, event planning and operations, technical support, promotion, training and other."],"選擇「其他」時，按表單提示補充類別名稱；工作內容應寫明完成事項、負責範圍及可供核對的結果。":["选择“其他”时，按表单提示补充类别名称；工作内容应写明完成事项、负责范围及可供核对的结果。","If you choose “Other”, provide a category name. Describe completed work, your responsibilities and verifiable outcomes."],"輸入分數（-100 至 100，不能為 0），檢查資料後按「保存紀錄」。正數代表加分，負數代表扣分；請按團隊既定準則填寫。":["输入分数（-100 至 100，不能为 0），检查资料后点击“保存记录”。正数代表加分，负数代表扣分；请按团队既定准则填写。","Enter points (-100 to 100, excluding zero), review the details and select “Save record”. Positive values add points; negative values deduct points."],"查找、修改及審核":["查找、修改及审核","Find, edit and review"],"展開「搜尋及篩選」，可按編號、工作人員名稱、Discord ID、類別或內容關鍵字搜尋，並按紀錄狀態篩選。":["展开“搜索及筛选”，可按编号、工作人员名称、Discord ID、类别或内容关键词搜索，并按记录状态筛选。","Expand “Search and filters” to search by ID, staff name, Discord ID, category or content, and filter by record status."],"具備修改權限的人員可修改標題、類別、工作內容及分數；修改前請核對工作人員、類別、內容及分數。":["具备修改权限的人员可修改标题、类别、工作内容及分数；修改前请核对工作人员、类别、内容及分数。","Users with edit permission can change the title, category, description and points. Verify all fields before saving."],"審核者按實際權限處理紀錄。回退時應提供清楚原因；紀錄會保留回退者、身分組及時間等歷史資料。":["审核者按实际权限处理记录。退回时应提供清楚原因；记录会保留退回者、身份组及时间等历史数据。","Reviewers act according to their permissions. Provide a clear reason when returning a record; the history retains the reviewer, role and timestamp."],"永久刪除與回退不同，而且不能復原；只有在確認符合管理規則及具備相應權限時才可使用。":["永久删除与退回不同，而且无法恢复；只有在确认符合管理规则及具备相应权限时才可使用。","Permanent deletion is different from returning a record and cannot be undone. Use it only when policy and permissions allow."],"建議寫法":["建议写法","Writing guidance"],"以「完成事項＋具體成果＋可核對資料」描述工作，避免只寫「已處理」等難以判斷的內容。":["以“完成事项＋具体成果＋可核对数据”描述工作，避免只写“已处理”等难以判断的内容。","Describe work using completed tasks, concrete outcomes and verifiable evidence. Avoid vague notes such as “handled”."],"4. 交流論壇":["4. 交流论坛","4. Forum"],"從側邊選單開啟「交流論壇」，論壇位於社群中心，緊接貢獻紀錄之後。":["从侧边菜单打开“交流论坛”，论坛位于社群中心，紧接贡献记录之后。","Open “Forum” from the navigation drawer. It is under Community, after Contribution records."],"在頁面下方訊息欄輸入內容，按「發送」提交；每則訊息最多 2,000 字。":["在页面下方消息栏输入内容，点击“发送”提交；每条消息最多 2,000 字。","Enter your message in the composer at the bottom and select “Send”. Each message is limited to 2,000 characters."],"論壇每 15 秒自動更新一次；亦可按「重新整理」立即載入最新內容。":["论坛每 15 秒自动更新一次；也可点击“刷新”立即加载最新内容。","The forum refreshes every 15 seconds. Select “Refresh” to load the latest messages immediately."],"作者名稱旁會顯示已配置的最高 Discord 職級標籤。":["作者名称旁会显示已配置的最高 Discord 职级标签。","The author's highest configured Discord role label appears beside their name."],"可按權限修改或刪除自己的訊息；具備論壇管理權限的人員可按授權管理其他訊息。":["可按权限修改或删除自己的消息；具备论坛管理权限的人员可按授权管理其他消息。","You may edit or delete your own messages if permitted. Forum moderators can manage other messages within their permissions."],"交流守則":["交流守则","Community guidelines"],"請保持尊重及清晰表達。不要張貼密碼、登入憑證、私人聯絡資料或其他不必要的敏感個人資料。":["请保持尊重并清晰表达。不要张贴密码、登录凭证、私人联系资料或其他不必要的敏感个人资料。","Be respectful and clear. Do not post passwords, login credentials, private contact details or unnecessary sensitive personal data."],"5. 建議中心":["5. 建议中心","5. Suggestions"],"提交改善建議，並查看處理進度及審批歷史。":["提交改进建议，并查看处理进度及审批历史。","Submit improvement ideas and track their progress and review history."],"開啟「建議中心」，展開「提交新建議」。":["打开“建议中心”，展开“提交新建议”。","Open “Suggestions” and expand “Submit suggestion”."],"標題應簡潔指出主題；詳細內容建議包括現況／問題、建議做法、原因及預期效果。":["标题应简洁指出主题；详细内容建议包括现状／问题、建议做法、原因及预期效果。","Use a concise title. Include the current situation or problem, proposed solution, rationale and expected outcome."],"按「提交建議」後，可在列表查看狀態及後續處理。":["点击“提交建议”后，可在列表查看状态及后续处理。","After submitting, check the list for status and follow-up."],"如狀態顯示「要求修改」，按頁面提供的修改功能補充資料，再依指示重新提交。":["如状态显示“要求修改”，使用页面提供的修改功能补充资料，再按指示重新提交。","If the status is “Revision requested”, use the edit function to add information and resubmit as instructed."],"按「查看審批歷史」可了解歷次決定及審核者；搜尋及狀態篩選可協助找回舊建議。":["点击“查看审批历史”可了解历次决定及审核者；搜索及状态筛选可帮助找回旧建议。","Select “Review history” to see previous decisions and reviewers. Search and status filters help locate older suggestions."],"提交前檢查":["提交前检查","Before submitting"],"確認建議具體可行，避免重複提交相同內容；如有相關討論或例子，可在內容中簡要交代。":["确认建议具体可行，避免重复提交相同内容；如有相关讨论或例子，可在内容中简要说明。","Make sure the suggestion is actionable and not a duplicate. Briefly include relevant discussions or examples."],"6. 投票中心":["6. 投票中心","6. Polls"],"建立議案、參與投票及查閱投票結果。":["创建议案、参与投票及查阅投票结果。","Create proposals, cast votes and review results."],"開啟「投票中心」，如有建立權限，展開「建立新投票」。":["打开“投票中心”，如有创建权限，展开“创建新投票”。","Open “Polls” and expand “Create poll” if you have permission."],"輸入清楚的標題及說明；每個選項獨立一行，最少兩項、最多十項。":["输入清晰的标题及说明；每个选项单独一行，最少两项、最多十项。","Enter a clear title and description. Put each option on a separate line; provide 2 to 10 options."],"開始及結束時間可留空；如需設定，請留意欄位使用 UTC+8，提交前核對時間及選項。":["开始及结束时间可留空；如需设置，请留意字段使用 UTC+8，提交前核对时间及选项。","Start and end times are optional. If set, note that the fields use UTC+8 and verify all details before submitting."],"按「建立投票草稿」建立草稿，再按頁面提供且符合權限的操作管理投票狀態。":["点击“创建投票草稿”建立草稿，再按页面提供且符合权限的操作管理投票状态。","Select “Create poll draft”, then use the available actions to manage the poll according to your permissions."],"符合資格的人員可按頁面規則投票；可透過關鍵字及投票狀態篩選查找項目。":["符合资格的人员可按页面规则投票；可通过关键词及投票状态筛选查找项目。","Eligible members may vote according to the page rules. Use keywords and status filters to find polls."],"注意":["注意","Note"],"建立草稿不等於投票已開始。請確認投票狀態、開始時間及結束時間，再通知相關成員。":["创建草稿不代表投票已开始。请确认投票状态、开始时间及结束时间，再通知相关成员。","Creating a draft does not start a poll. Confirm its status and schedule before notifying members."],"7. 安全及私隱":["7. 安全及隐私","7. Security and privacy"],"只使用自己的 Discord 帳戶登入，不要分享帳戶、授權連結、驗證資料或工作階段資訊。":["只使用自己的 Discord 账户登录，不要分享账户、授权链接、验证资料或会话信息。","Sign in only with your own Discord account. Never share account access, authorization links, verification details or session information."],"不要在貢獻紀錄、建議或論壇張貼密碼、登入憑證、私人聯絡資料或不必要的敏感資料。":["不要在贡献记录、建议或论坛张贴密码、登录凭证、私人联系资料或不必要的敏感数据。","Do not post passwords, login credentials, private contact details or unnecessary sensitive information in records, suggestions or the forum."],"網站功能及操作按伺服器實際授予的權限執行；如介面顯示與預期不符，請向負責人查詢，不要嘗試繞過限制。":["网站功能及操作按服务器实际授予的权限执行；如界面显示与预期不符，请向负责人查询，不要尝试绕过限制。","Features and actions follow permissions granted by the server. Contact an administrator if the interface differs from expectations; do not bypass restrictions."],"如發現異常登入、權限不符、資料錯誤或疑似安全問題，記下發生時間及畫面提示，盡快向負責人報告。":["如发现异常登录、权限不符、数据错误或疑似安全问题，记下发生时间及画面提示，尽快向负责人报告。","Report suspicious sign-ins, incorrect permissions, data errors or potential security issues. Include the time and on-screen message."],"個人資料處理方式請參閱頁尾的「個人資料及私隱聲明」。":["个人资料处理方式请参阅页尾的“个人资料及隐私声明”。","See the privacy notice in the footer for details on personal data handling."],"開啟個人資料及私隱聲明 →":["打开个人资料及隐私声明 →","Open privacy notice →"],"8. 常見問題":["8. 常见问题","8. FAQ"],"登入後看不到某個功能，怎麼辦？":["登录后看不到某个功能，怎么办？","A feature is missing after sign-in. What should I do?"],"功能會按伺服器實際授予的權限顯示。請確認登入的是正確 Discord 帳戶；如仍有疑問，聯絡負責人核對身分組及權限。":["功能会按服务器实际授予的权限显示。请确认登录的是正确 Discord 账户；如仍有疑问，联系负责人核对身份组及权限。","Features appear according to server permissions. Check that you signed in with the correct Discord account; contact an administrator if unsure."],"名冊或紀錄沒有即時更新？":["名册或记录没有即时更新？","The roster or records are not up to date."],"部分資料會使用短時間快取或依賴 Discord 同步。先使用頁面提供的重新整理／同步功能；如問題持續，記下項目編號及發生時間再報告。":["部分数据会使用短时间缓存或依赖 Discord 同步。先使用页面提供的刷新／同步功能；如问题持续，记下项目编号及发生时间再报告。","Some data is briefly cached or depends on Discord sync. Try Refresh or Sync first. If the issue persists, report the item ID and time."],"為甚麼我不能修改、回退或刪除紀錄？":["为什么我不能修改、退回或删除记录？","Why can't I edit, return or delete a record?"],"不同操作使用不同權限。請確認目前帳戶是否具備相應權限；不要透過其他帳戶或非正常方式嘗試操作。":["不同操作使用不同权限。请确认当前账户是否具备相应权限；不要通过其他账户或非正常方式尝试操作。","Different actions require different permissions. Check your account's access; do not use another account or attempt unauthorized workarounds."],"投票的時間以哪個時區為準？":["投票的时间以哪个时区为准？","Which time zone do polls use?"],"網站日期及時間欄位統一使用 UTC+8。建立或管理投票前，請再次核對開始及結束時間。":["网站日期及时间字段统一使用 UTC+8。创建或管理投票前，请再次核对开始及结束时间。","All date and time fields use UTC+8. Verify start and end times before creating or managing a poll."],"遇到錯誤時應提供甚麼資料？":["遇到错误时应提供什么资料？","What information should I provide when reporting an error?"],"提供功能頁面、項目編號（如有）、發生時間、錯誤提示及必要截圖；請先遮蓋不相關個人資料，切勿傳送密碼、Token 或 Session 資訊。":["提供功能页面、项目编号（如有）、发生时间、错误提示及必要截图；请先遮盖不相关个人资料，切勿发送密码、Token 或 Session 信息。","Include the page, item ID if available, time, error message and relevant screenshots. Redact unrelated personal data; never send passwords, tokens or session details."],"本指南按目前網站功能編寫；實際可用操作仍以伺服器核實的權限及頁面顯示為準。如教學與介面不一致，請向負責人回報。":["本指南按当前网站功能编写；实际可用操作仍以服务器核实的权限及页面显示为准。如教程与界面不一致，请向负责人反馈。","This guide reflects current features. Actual access depends on server-verified permissions and the interface. Report discrepancies to an administrator."],"逐一調整已配置 Discord 身分組在網站內的所有權限":["逐一调整已配置 Discord 身份组在网站内的所有权限","Configure all website permissions for each mapped Discord role"],"Discord 身分組":["Discord 身份组","Discord role"],"選擇身分組以查看及修改權限。":["选择身份组以查看及修改权限。","Choose a role to view and edit its permissions."],"載入權限資料中…":["正在加载权限数据…","Loading permission data…"],"保存此身分組權限":["保存此身份组权限","Save role permissions"],"網站訪問、登入、操作、詳細審計及安全事件":["网站访问、登录、操作、详细审计及安全事件","Website visits, sign-ins, actions, detailed audit and security events"],"全部展開":["全部展开","Expand all"],"全部收合":["全部收起","Collapse all"],"監察及查詢":["监控及查询","Monitoring and search"],"安全狀態、異常訊號及共通搜尋條件":["安全状态、异常信号及通用搜索条件","Security status, alerts and shared search filters"],"安全監察概覽":["安全监控概览","Security overview"],"異常訊號及系統健康":["异常信号及系统健康","Alerts and system health"],"最近 15 分鐘異常訊號，以及最近 24 小時系統活動分佈":["最近 15 分钟异常信号，以及最近 24 小时系统活动分布","Alerts in the last 15 minutes and system activity over 24 hours"],"聚合統計 · 不顯示 IP":["聚合统计 · 不显示 IP","Aggregated statistics · IP addresses hidden"],"異常訊號":["异常信号","Alerts"],"載入監察資料中…":["正在加载监控数据…","Loading monitoring data…"],"最近 24 小時事件統計":["最近 24 小时事件统计","Event statistics · last 24 hours"],"效能診斷（本工作階段）":["性能诊断（本会话）","Performance diagnostics (this session)"],"頁面及 API 載入耗時":["页面及 API 加载耗时","Page and API load times"],"只顯示目前營運方瀏覽器工作階段最近 80 次 API 請求；重新整理頁面後重置，不會寫入伺服器或資料庫。":["只显示当前运营方浏览器会话最近 80 次 API 请求；刷新页面后重置，不会写入服务器或数据库。","Shows the latest 80 API requests in this operator browser session only. Resets on refresh; nothing is written to the server or database."],"清除本機數據":["清除本地数据","Clear local samples"],"API 路徑":["API 路径","API route"],"瀏覽器耗時":["浏览器耗时","Browser time"],"Worker 耗時":["Worker 耗时","Worker time"],"D1 耗時":["D1 耗时","D1 time"],"D1 工作量":["D1 工作量","D1 workload"],"尚未量度 API 請求。":["尚未测量 API 请求。","No API requests measured yet."],"日誌共通搜尋及篩選":["日志通用搜索及筛选","Shared log search and filters"],"未套用":["未应用","Not applied"],"關鍵字（名稱、Discord ID、路徑或詳情）":["关键词（名称、Discord ID、路径或详情）","Keyword (name, Discord ID, route or details)"],"登入／操作／安全事件代碼（適用於事件紀錄，可留空）":["登录／操作／安全事件代码（适用于事件记录，可留空）","Sign-in, action or security event code (optional)"],"開始日期（UTC+8）":["开始日期（UTC+8）","Start date (UTC+8)"],"結束日期（UTC+8）":["结束日期（UTC+8）","End date (UTC+8)"],"時間排序":["时间排序","Sort by time"],"套用篩選":["应用筛选","Apply filters"],"匯出詳細審計紀錄 CSV":["导出详细审计记录 CSV","Export detailed audit CSV"],"共通條件適用於所有日誌分類；CSV 匯出詳細審計紀錄，必須選擇日期，單次最多 31 日、5,000 筆。所有時間均為 UTC+8。":["通用条件适用于所有日志分类；CSV 导出详细审计记录，必须选择日期，单次最多 31 天、5,000 条。所有时间均为 UTC+8。","Shared filters apply to all log categories. CSV audit exports require a date range, up to 31 days and 5,000 rows. All times use UTC+8."],"成員活動":["成员活动","Member activity"],"網站訪問及帳戶登入紀錄":["网站访问及账户登录记录","Website visits and account sign-ins"],"網站訪問紀錄":["网站访问记录","Website visits"],"按識別碼合併瀏覽紀錄，分為未登入訪客及已關聯 Discord 帳戶的登入用戶。":["按标识符合并浏览记录，分为未登录访客及已关联 Discord 账户的登录用户。","Visits are grouped by identifier into anonymous visitors and users linked to Discord accounts."],"訪客（未登入用戶）":["访客（未登录用户）","Visitors (signed out)"],"登入用戶":["登录用户","Signed-in users"],"登入紀錄":["登录记录","Sign-in records"],"操作及審計":["操作及审计","Actions and audit"],"日常操作紀錄及重要管理操作追蹤":["日常操作记录及重要管理操作跟踪","Routine actions and important administrative changes"],"操作紀錄":["操作记录","Activity log"],"詳細審計紀錄":["详细审计记录","Detailed audit log"],"安全及系統":["安全及系统","Security and system"],"安全事件、異常請求及系統錯誤":["安全事件、异常请求及系统错误","Security events, unusual requests and system errors"],"安全與系統錯誤紀錄":["安全与系统错误记录","Security and system errors"],"登入工作階段管理":["登录会话管理","Session management"],"查看有效登入摘要及撤銷指定帳戶的登入狀態":["查看有效登录摘要及撤销指定账户的登录状态","View active session summaries and revoke an account's sessions"],"只顯示有效工作階段摘要，不會顯示 Session Token。超過 30 分鐘未活動或已到期的工作階段會自動清理；撤銷後，對方需要重新登入。":["只显示有效会话摘要，不会显示 Session Token。超过 30 分钟未活动或已到期的会话会自动清理；撤销后，对方需要重新登录。","Only active session summaries are shown; session tokens are never exposed. Sessions idle for over 30 minutes or expired are cleaned up. Revoked users must sign in again."],"只預覽前端權限呈現，不會更改 Discord 身分組或資料庫。":["只预览前端权限显示，不会更改 Discord 身份组或数据库。","Previews permission display only; it does not change Discord roles or the database."],"模擬模式已啟用：所有寫入操作均已封鎖。":["模拟模式已启用：所有写入操作均已封锁。","Simulation mode is active: all write operations are blocked."],"模擬 Discord 職位":["模拟 Discord 职位","Simulated Discord role"],"啟動模擬":["启动模拟","Start simulation"],"退出模擬":["退出模拟","Exit simulation"],"修改貢獻紀錄":["修改贡献记录","Edit contribution"],"取消":["取消","Cancel"],"保存修改":["保存修改","Save changes"],"個人資料及私隱聲明":["个人资料及隐私声明","Privacy notice"]} );
Object.assign(UI_TRANSLATIONS, {
  "修改":["修改","Edit"],"同意":["同意","Approve"],"提出異議":["提出异议","Object"],
  "回退":["退回","Return"],"永久刪除":["永久删除","Delete permanently"],"已回退":["已退回","Returned"],
  "持續開發網站":["持续开发网站","Continuously developing the website"],"沒有":["没有","None"],
  "未提供":["未提供","Not provided"],"未知":["未知","Unknown"],"未設定":["未设置","Not set"],
  "時間不詳":["时间不详","Unknown time"],"沒有附加理由":["没有附加理由","No additional reason"],
  "未提供理由":["未提供理由","No reason provided"],"沒有符合條件的工作人員":["没有符合条件的工作人员","No matching staff members"],
  "尚未有貢獻紀錄":["尚未有贡献记录","No contribution records yet"],"建立":["创建","Created"],
  "審核者":["审核者","Reviewer"],"回退原因":["退回原因","Return reason"],"回退者":["退回者","Returned by"],
  "工作人員名稱":["工作人员名称","Staff name"],"身份":["身份","Identity"],"營運方":["运营方","Operations"],"理事會":["理事会","Board of Directors"],"監督員":["监督员","Supervisor"],"管理員":["管理员","Administrator"],"版主":["版主","Moderator"],"糾察":["纠察","Disciplinary officer"],"實習":["实习","Trainee"]
});
Object.assign(UI_TRANSLATIONS, {"類別":["类别","Category"],"第 1 / 1 頁 · 共 0 項":["第 1 / 1 页 · 共 0 项","Page 1 of 1 · 0 items"],"關鍵字（編號、標題、內容、提交者或 Discord ID）":["关键词（编号、标题、内容、提交者或 Discord ID）","Keyword (ID, title, content, submitter or Discord ID)"],"關鍵字（編號、標題、說明或建立者 Discord ID）":["关键词（编号、标题、说明或创建者 Discord ID）","Keyword (ID, title, description or creator Discord ID)"],"團隊討論空間 · 每 15 秒增量更新":["团队讨论空间 · 每 15 秒增量更新","Team discussion space · refreshes every 15 seconds"],"載入中…":["加载中…","Loading…"],"載入論壇訊息中…":["正在加载论坛消息…","Loading forum messages…"],"注意：瀏覽器耗時包含網絡傳輸及回應本文解析；Worker／D1 數據來自 Server-Timing。未提供的欄位不會推算為 0。":["注意：浏览器耗时包含网络传输及响应正文解析；Worker／D1 数据来自 Server-Timing。未提供的字段不会推算为 0。","Note: Browser time includes network transfer and response parsing. Worker/D1 values come from Server-Timing; missing values are not treated as zero."],"夜神教伺服器後台 ·":["夜神教服务器后台 ·","NightGod Staff Hub ·"],"請先登入":["请先登录","Please sign in first"],"暫時無法確認登入狀態；工作區已暫停操作，這不代表你已登出。請重試。":["暂时无法确认登录状态；工作区已暂停操作，这不代表你已退出登录。请重试。","Unable to verify your session. The workspace is paused; this does not mean you are signed out. Please retry."],"暫時無法確認登入狀態":["暂时无法确认登录状态","Unable to verify sign-in status"],"連線或驗證服務暫時未能完成回應。這不代表你已登出，請稍後重試。":["连接或验证服务暂时未能完成响应。这不代表你已退出登录，请稍后重试。","The connection or verification service did not respond in time. You are not necessarily signed out; try again later."],"連線失敗":["连接失败","Connection failed"],"隱身已開啟":["隐身已开启","Hidden presence enabled"],"隱身已關閉":["隐身已关闭","Hidden presence disabled"],"尚未完成同步":["尚未完成同步","Sync not yet complete"],"同步處理中":["正在同步","Syncing"],"等待下一頁同步":["等待下一页同步","Waiting for the next sync page"],"閒置":["空闲","Idle"],"尚無資料":["暂无数据","No data yet"],"已量度 API":["已测量 API","API requests measured"],"平均瀏覽器耗時":["平均浏览器耗时","Average browser time"],"平均 Worker 耗時":["平均 Worker 耗时","Average Worker time"],"平均 D1 耗時":["平均 D1 耗时","Average D1 time"],"模擬模式已啟用：所有寫入操作均已封鎖。":["模拟模式已启用：所有写入操作均已封锁。","Simulation mode is active: all write operations are blocked."]} );

Object.assign(UI_TRANSLATIONS, {
  "類別": {"zh-Hans":"类别","en":"Category"},
  "退回原因": {"zh-Hans":"退回原因","en":"Return reason"},
  "回退原因": {"zh-Hans":"退回原因","en":"Return reason"},
  "退回者": {"zh-Hans":"退回者","en":"Returned by"},
  "回退者": {"zh-Hans":"退回者","en":"Returned by"},
  "類別：": {"zh-Hans":"类别：","en":"Category: "},
  "退回原因：": {"zh-Hans":"退回原因：","en":"Return reason: "},
  "回退原因：": {"zh-Hans":"退回原因：","en":"Return reason: "},
  "退回者：": {"zh-Hans":"退回者：","en":"Returned by: "},
  "回退者：": {"zh-Hans":"退回者：","en":"Returned by: "}
});

Object.assign(UI_TRANSLATIONS, {
  "重新整理": {"zh-Hans":"刷新","en":"Refresh"},
  "搜尋訊息": {"zh-Hans":"搜索消息","en":"Search messages"},
  "搜尋訊息內容或發言者…": {"zh-Hans":"搜索消息内容或发言者…","en":"Search message content or author…"},
  "排列方式": {"zh-Hans":"排序方式","en":"Sort"},
  "由舊至新": {"zh-Hans":"由旧至新","en":"Oldest first"},
  "由新至舊": {"zh-Hans":"由新至旧","en":"Newest first"},
  "跳至最新": {"zh-Hans":"跳至最新","en":"Jump to latest"},
  "載入論壇訊息中…": {"zh-Hans":"正在加载论坛消息…","en":"Loading forum messages…"},
  "論壇目前還沒有訊息，發送第一則訊息吧。": {"zh-Hans":"论坛目前还没有消息，发送第一条消息吧。","en":"There are no forum messages yet. Start the conversation."},
  "發表新訊息": {"zh-Hans":"发表新消息","en":"Post a message"},
  "與團隊分享消息、提出問題或協調工作": {"zh-Hans":"与团队分享消息、提出问题或协调工作","en":"Share updates, ask questions, or coordinate with the team"},
  "已編輯": {"zh-Hans":"已编辑","en":"Edited"},
  "提交者：": {"zh-Hans":"提交者：","en":"Submitted by: "},
  "查看審批歷史": {"zh-Hans":"查看审批历史","en":"View review history"},
  "刪除建議": {"zh-Hans":"删除建议","en":"Delete suggestion"},
  "審批決定": {"zh-Hans":"审批决定","en":"Review decision"},
  "審批意見": {"zh-Hans":"审批意见","en":"Review comment"},
  "填寫審批意見": {"zh-Hans":"填写审批意见","en":"Enter a review comment"},
  "提交審批": {"zh-Hans":"提交审批","en":"Submit review"},
  "修改並重新提交": {"zh-Hans":"修改并重新提交","en":"Revise and resubmit"},
  "新標題": {"zh-Hans":"新标题","en":"New title"},
  "修改內容": {"zh-Hans":"修改内容","en":"Revised content"},
  "重新提交": {"zh-Hans":"重新提交","en":"Resubmit"},
  "目前沒有建議紀錄": {"zh-Hans":"目前没有建议记录","en":"No suggestions found"},
  "審核者：": {"zh-Hans":"审核者：","en":"Reviewer: "},
  "提出異議": {"zh-Hans":"提出异议","en":"Object"},
  "回退": {"zh-Hans":"退回","en":"Return"},
  "永久刪除": {"zh-Hans":"永久删除","en":"Delete permanently"},
  "已回退": {"zh-Hans":"已退回","en":"Returned"},
  "建立議案、參與投票及查看票數": {"zh-Hans":"创建议案、参与投票及查看票数","en":"Create polls, vote, and view results"},
  "建立新投票": {"zh-Hans":"创建新投票","en":"Create poll"},
  "投票標題": {"zh-Hans":"投票标题","en":"Poll title"},
  "輸入投票標題": {"zh-Hans":"输入投票标题","en":"Enter poll title"},
  "投票說明": {"zh-Hans":"投票说明","en":"Poll description"},
  "投票選項（每行一個，最少兩個，最多十個）": {"zh-Hans":"投票选项（每行一个，最少两个，最多十个）","en":"Poll options (one per line, 2–10)"},
  "開始時間（UTC+8，可留空）": {"zh-Hans":"开始时间（UTC+8，可留空）","en":"Start time (UTC+8, optional)"},
  "結束時間（UTC+8，可留空）": {"zh-Hans":"结束时间（UTC+8，可留空）","en":"End time (UTC+8, optional)"},
  "建立投票草稿": {"zh-Hans":"创建投票草稿","en":"Save poll draft"},
  "目前沒有投票項目": {"zh-Hans":"目前没有投票项目","en":"No polls available"},
  "查看詳情及結果": {"zh-Hans":"查看详情及结果","en":"View details and results"},
  "刪除投票": {"zh-Hans":"删除投票","en":"Delete poll"},
  "開放投票": {"zh-Hans":"开放投票","en":"Open poll"},
  "取消草稿": {"zh-Hans":"取消草稿","en":"Cancel draft"},
  "結束投票": {"zh-Hans":"结束投票","en":"Close poll"},
  "取消投票": {"zh-Hans":"取消投票","en":"Cancel poll"},
  "票數：": {"zh-Hans":"票数：","en":"Votes: "},
  "開始：": {"zh-Hans":"开始：","en":"Starts: "},
  "結束：": {"zh-Hans":"结束：","en":"Ends: "},
  "草稿": {"zh-Hans":"草稿","en":"Draft"},
  "進行中": {"zh-Hans":"进行中","en":"Open"},
  "已結束": {"zh-Hans":"已结束","en":"Closed"},
  "已取消": {"zh-Hans":"已取消","en":"Cancelled"},
  "建立者：": {"zh-Hans":"创建者：","en":"Created by: "},
  "投票選項及結果": {"zh-Hans":"投票选项及结果","en":"Poll options and results"},
  "你的選擇": {"zh-Hans":"你的选择","en":"Your choice"},
  "未設定": {"zh-Hans":"未设置","en":"Not set"},
  "時間不詳": {"zh-Hans":"时间不详","en":"Time unavailable"},
  "載入審批歷史中…": {"zh-Hans":"正在加载审批历史…","en":"Loading review history…"},
  "最後更新：": {"zh-Hans":"最后更新：","en":"Last updated: "},
  "正在更新…": {"zh-Hans":"正在更新…","en":"Updating…"},
  "更新失敗：": {"zh-Hans":"更新失败：","en":"Update failed: "},
  "沒有附加理由": {"zh-Hans":"没有附加理由","en":"No additional reason"},
  "未提供理由": {"zh-Hans":"未提供理由","en":"No reason provided"},
  "未提供": {"zh-Hans":"未提供","en":"Not provided"},
  "伺服器分析": {"zh-Hans":"服务器分析","en":"Server analytics"},
  "查看伺服器分析": {"zh-Hans":"查看服务器分析","en":"View server analytics"},
  "伺服器成員": {"zh-Hans":"服务器成员","en":"Server members"},
  "目前在線": {"zh-Hans":"当前在线","en":"Currently online"},
  "伺服器加成": {"zh-Hans":"服务器加成","en":"Server boosts"},
  "頻道總數": {"zh-Hans":"频道总数","en":"Total channels"},
  "表情符號": {"zh-Hans":"表情符号","en":"Emojis"},
  "伺服器貼圖": {"zh-Hans":"服务器贴图","en":"Stickers"},
  "頻道結構": {"zh-Hans":"频道结构","en":"Channel breakdown"},
  "工作人員身分組分布": {"zh-Hans":"工作人员身份组分布","en":"Staff role distribution"},
  "已配置身分組工作人員": {"zh-Hans":"已配置身份组工作人员","en":"Staff with mapped roles"},
  "成員人數趨勢": {"zh-Hans":"成员人数趋势","en":"Member trend"},
  "每日快照": {"zh-Hans":"每日快照","en":"Daily snapshots"},
  "歷史資料累積中": {"zh-Hans":"历史数据累积中","en":"Collecting historical data"},
  "每日首次查看時記錄一筆統計；最多保留 90 日。": {"zh-Hans":"每日首次查看时记录一笔统计；最多保留 90 天。","en":"One snapshot is recorded on the first daily view; up to 90 days are retained."},
  "只計算網站已同步工作人員持有的已配置身分組；同一人可計入多個身分組。": {"zh-Hans":"只统计网站已同步工作人员持有的已配置身份组；同一人可计入多个身份组。","en":"Counts mapped roles held by staff synced to this site; one person may appear in multiple roles."},
  "Discord 提供的約數": {"zh-Hans":"Discord 提供的约数","en":"Approximate count from Discord"},
  "不包括 @everyone": {"zh-Hans":"不包括 @everyone","en":"Excludes @everyone"},
  "包括分類頻道": {"zh-Hans":"包括分类频道","en":"Includes categories"},
  "伺服器功能": {"zh-Hans":"服务器功能","en":"Server features"},
  "驗證等級": {"zh-Hans":"验证等级","en":"Verification level"},
  "尚未配置可統計的工作人員身分組。": {"zh-Hans":"尚未配置可统计的工作人员身份组。","en":"No mapped staff roles are configured."},
  "文字": {"zh-Hans":"文字","en":"Text"}, "公告": {"zh-Hans":"公告","en":"Announcements"}, "語音": {"zh-Hans":"语音","en":"Voice"},
  "舞台": {"zh-Hans":"舞台","en":"Stage"}, "論壇": {"zh-Hans":"论坛","en":"Forum"}, "媒體": {"zh-Hans":"媒体","en":"Media"}, "分類": {"zh-Hans":"分类","en":"Categories"},
  "無": {"zh-Hans":"无","en":"None"}, "低": {"zh-Hans":"低","en":"Low"}, "中": {"zh-Hans":"中","en":"Medium"}, "高": {"zh-Hans":"高","en":"High"}, "最高": {"zh-Hans":"最高","en":"Highest"},
  "資料更新時間": {"zh-Hans":"数据更新时间","en":"Updated at"},
  "已同步且有效的帳戶": {"zh-Hans":"已同步且有效的账户","en":"Synced active accounts"},
  "伺服器表情符號": {"zh-Hans":"服务器表情符号","en":"Server emojis"},
  "伺服器貼圖": {"zh-Hans":"服务器贴图","en":"Server stickers"},
  "等級": {"zh-Hans":"等级","en":"Tier"},
  "未知": {"zh-Hans":"未知","en":"Unknown"},
  "人": {"zh-Hans":"人","en":"members"},
  "上限": {"zh-Hans":"上限","en":"Maximum"},
  "正在向 Discord 取得伺服器統計…": {"zh-Hans":"正在从 Discord 获取服务器统计…","en":"Fetching server statistics from Discord…"}
});


Object.assign(UI_TRANSLATIONS, {
  "刪除": {"zh-Hans":"删除","en":"Delete"},
  "找不到符合搜尋條件的訊息": {"zh-Hans":"找不到符合搜索条件的消息","en":"No messages match this search."},
  "修改論壇訊息：": {"zh-Hans":"修改论坛消息：","en":"Edit forum message:"},
  "確定刪除這則論壇訊息？": {"zh-Hans":"确定删除这条论坛消息？","en":"Delete this forum message?"},
  "訊息不可留空或超過 2,000 字。": {"zh-Hans":"消息不能为空或超过 2,000 字。","en":"Message cannot be empty or exceed 2,000 characters."},
  "載入失敗：": {"zh-Hans":"加载失败：","en":"Failed to load: "}
});

Object.assign(UI_TRANSLATIONS, {
  "Discord 伺服器即時概況、頻道結構及已配置工作人員身分組分布": {
    "zh-Hans": "Discord 服务器实时概况、频道结构及已配置工作人员身份组分布",
    "en": "Live Discord server overview, channel breakdown and mapped staff role distribution"
  },
  "尚未載入分析資料": {
    "zh-Hans": "尚未加载分析数据",
    "en": "Analytics data has not been loaded"
  },
  "載入伺服器分析資料中…": {
    "zh-Hans": "正在加载服务器分析数据…",
    "en": "Loading server analytics…"
  },
  "注意：Discord 成員及在線人數為 API 提供的約數；身分組分布只統計本網站已同步的工作人員。歷史增減趨勢尚未開始累積，不會以即時快照假裝成歷史數據。": {
    "zh-Hans": "注意：Discord 成员及在线人数为 API 提供的约数；身份组分布只统计本网站已同步的工作人员。历史增减趋势尚未开始累积，不会以实时快照冒充历史数据。",
    "en": "Note: Discord member and online counts are approximate figures provided by the API. Role distribution includes only staff synchronized to this site. Historical trends have not yet accumulated; live snapshots are not presented as historical data."
  }
});

Object.assign(UI_TRANSLATIONS, {
  "正在驗證": { "zh-Hans": "正在验证", "en": "AUTHENTICATING" },
  "工作人員專用管理平台": { "zh-Hans": "工作人员专用管理平台", "en": "PRIVATE STAFF MANAGEMENT" },
  "工作人員使用指南": { "zh-Hans": "工作人员使用指南", "en": "STAFF HUB HANDBOOK" },
  "工作人員管理": { "zh-Hans": "工作人员管理", "en": "STAFF MANAGEMENT" }
});


Object.assign(UI_TRANSLATIONS, {
  "正在載入投票資料……": { "zh-Hans": "正在加载投票资料……", "en": "Loading poll details…" },
  "建立中……": { "zh-Hans": "创建中……", "en": "Creating…" },
  "投票草稿已建立。": { "zh-Hans": "投票草稿已创建。", "en": "Poll draft created." },
  "請先選擇一個投票選項。": { "zh-Hans": "请先选择一个投票选项。", "en": "Select a poll option first." },
  "確定提交選票？提交後不能更改。": { "zh-Hans": "确定提交选票？提交后不能更改。", "en": "Submit this vote? You cannot change it later." },
  "投票成功。": { "zh-Hans": "投票成功。", "en": "Vote submitted." },
  "確定刪除這項投票？它會從公開列表隱藏，投票及審計資料會保留。": { "zh-Hans": "确定删除这项投票？它会从公开列表隐藏，投票及审计资料会保留。", "en": "Delete this poll? It will be hidden from the public list; votes and audit records will be retained." },
  "投票狀態已更新。": { "zh-Hans": "投票状态已更新。", "en": "Poll status updated." },
  "你已經投過票，每項投票只可提交一次。": { "zh-Hans": "你已经投过票，每项投票只可提交一次。", "en": "You have already voted. Each person may vote only once." },
  "這項投票仍是草稿，尚未開放。": { "zh-Hans": "这项投票仍是草稿，尚未开放。", "en": "This poll is still a draft and is not open yet." },
  "這項投票已不接受新選票。": { "zh-Hans": "这项投票已不再接受新选票。", "en": "This poll is no longer accepting votes." }
});


Object.assign(UI_TRANSLATIONS, {
  "載入中…": { "zh-Hans": "加载中…", "en": "Loading…" },
  "正在更新最新紀錄": { "zh-Hans": "正在更新最新记录", "en": "Updating latest records" },
  "已更新": { "zh-Hans": "已更新", "en": "Updated" },
  "保存中…": { "zh-Hans": "保存中…", "en": "Saving…" },
  "請稍後再試": { "zh-Hans": "请稍后再试", "en": "Please try again later" },
  "已編輯": { "zh-Hans": "已编辑", "en": "Edited" },
  "在線": { "zh-Hans": "在线", "en": "Online" },
  "離線": { "zh-Hans": "离线", "en": "Offline" },
  "隱身已開啟": { "zh-Hans": "隐身已开启", "en": "Presence hidden" },
  "隱身已關閉": { "zh-Hans": "隐身已关闭", "en": "Presence visible" },
  "撤銷此帳戶所有登入": { "zh-Hans": "撤销此账户的所有登录", "en": "Revoke all sessions for this account" },
  "此設定會即時影響該身分組成員下一次 API 權限核實。": { "zh-Hans": "此设置会即时影响该身份组成员下一次 API 权限核实。", "en": "This setting takes effect the next time a member of this role has their API permissions verified." },
  "權限管理入口為受保護授權，不能在此新增或撤銷。": { "zh-Hans": "权限管理入口受保护授权控制，不能在此新增或撤销。", "en": "Access to permission management is protected and cannot be granted or revoked here." },
  "選擇身分組以查看及修改權限。": { "zh-Hans": "选择身份组以查看及修改权限。", "en": "Select a role to view and edit its permissions." },
  "進入工作區": { "zh-Hans": "进入工作区", "en": "Access workspace" },
  "管理網站權限及營運工具": { "zh-Hans": "管理网站权限及运营工具", "en": "Manage website permissions and operations tools" },
  "工作區": { "zh-Hans": "工作区", "en": "Workspace" },
  "審計": { "zh-Hans": "审计", "en": "Audit" },
  "查看工作人員列表": { "zh-Hans": "查看工作人员列表", "en": "View staff roster" },
  "管理工作人員": { "zh-Hans": "管理工作人员", "en": "Manage staff" },
  "修改基本資料": { "zh-Hans": "修改基本资料", "en": "Edit basic details" },
  "查看貢獻紀錄": { "zh-Hans": "查看贡献记录", "en": "View contribution records" },
  "新增貢獻紀錄": { "zh-Hans": "新增贡献记录", "en": "Create contribution records" },
  "修改貢獻紀錄": { "zh-Hans": "修改贡献记录", "en": "Edit contribution records" },
  "永久刪除貢獻紀錄": { "zh-Hans": "永久删除贡献记录", "en": "Permanently delete contribution records" },
  "審核貢獻紀錄": { "zh-Hans": "审核贡献记录", "en": "Review contribution records" },
  "回退貢獻紀錄": { "zh-Hans": "退回贡献记录", "en": "Return contribution records" },
  "查看建議": { "zh-Hans": "查看建议", "en": "View suggestions" },
  "提交建議": { "zh-Hans": "提交建议", "en": "Submit suggestions" },
  "審批建議": { "zh-Hans": "审批建议", "en": "Review suggestions" },
  "查看建議審批歷史": { "zh-Hans": "查看建议审批历史", "en": "View suggestion review history" },
  "查看投票": { "zh-Hans": "查看投票", "en": "View polls" },
  "建立投票": { "zh-Hans": "创建投票", "en": "Create polls" },
  "管理投票狀態": { "zh-Hans": "管理投票状态", "en": "Manage poll status" },
  "參與投票": { "zh-Hans": "参与投票", "en": "Vote in polls" },
  "查看審計紀錄": { "zh-Hans": "查看审计记录", "en": "View audit logs" },
  "查看交流論壇": { "zh-Hans": "查看交流论坛", "en": "View forum" },
  "發送論壇訊息": { "zh-Hans": "发送论坛消息", "en": "Post forum messages" },
  "修改自己的論壇訊息": { "zh-Hans": "修改自己的论坛消息", "en": "Edit own forum messages" },
  "刪除自己的論壇訊息": { "zh-Hans": "删除自己的论坛消息", "en": "Delete own forum messages" },
  "管理所有人的論壇訊息": { "zh-Hans": "管理所有人的论坛消息", "en": "Moderate all forum messages" },
  "工作人員": { "zh-Hans": "工作人员", "en": "Staff" }
});

Object.assign(UI_TRANSLATIONS, {
  "打開導覽選單": { "zh-Hans": "打开导航菜单", "en": "Open navigation menu" },
  "介面語言": { "zh-Hans": "界面语言", "en": "Interface language" },
  "顯示模式": { "zh-Hans": "显示模式", "en": "Appearance" },
  "主要導覽": { "zh-Hans": "主要导航", "en": "Main navigation" },
  "關閉導覽選單": { "zh-Hans": "关闭导航菜单", "en": "Close navigation menu" },
  "工作空間頻道": { "zh-Hans": "工作空间频道", "en": "Workspace channels" },
  "身分組篩選": { "zh-Hans": "身份组筛选", "en": "Role filters" },
  "選項一\n選項二": { "zh-Hans": "选项一\n选项二", "en": "Option 1\nOption 2" },
  "教學章節及功能導覽": { "zh-Hans": "教学章节及功能导航", "en": "Handbook section navigation" },
  "輸入關鍵字": { "zh-Hans": "输入关键词", "en": "Enter keywords" },
  "完整或部分 ID": { "zh-Hans": "完整或部分 ID", "en": "Full or partial ID" },
  "例如 login_success、contribution_created": { "zh-Hans": "例如 login_success、contribution_created", "en": "e.g. login_success, contribution_created" },
  "Discord 伺服器圖示": { "zh-Hans": "Discord 服务器图标", "en": "Discord server icon" }
});

Object.assign(UI_TRANSLATIONS, {
  "正在更新日誌…": { "zh-Hans": "正在更新日志…", "en": "Updating system logs…" },
  "團隊任務": { "zh-Hans": "团队任务", "en": "Team tasks" },
  "建立團隊任務": { "zh-Hans": "创建团队任务", "en": "Create team task" },
  "集中記錄工作安排、負責人及完成進度，讓團隊清楚知道下一步要做甚麼。": { "zh-Hans": "集中记录工作安排、负责人及完成进度，让团队清楚知道下一步要做什么。", "en": "Keep work assignments, owners and progress in one shared place." },
  "選擇 Discord 身分組": { "zh-Hans": "选择 Discord 身份组", "en": "Select Discord role" },
  "搜尋功能": { "zh-Hans": "搜索功能", "en": "Search permissions" },
  "輸入功能名稱或分類": { "zh-Hans": "输入功能名称或分类", "en": "Search by feature or category" },
  "只顯示已開放功能": { "zh-Hans": "只显示已开放功能", "en": "Show enabled only" },
  "保存變更": { "zh-Hans": "保存更改", "en": "Save changes" },
  "這些設定控制此 Discord 身分組在網站內可以使用的功能。": { "zh-Hans": "这些设置控制此 Discord 身份组在网站内可以使用的功能。", "en": "These settings control which website features this Discord role can use." },
  "只影響網站權限，不會修改 Discord 身分組本身。": { "zh-Hans": "只影响网站权限，不会修改 Discord 身份组本身。", "en": "These settings affect website access only; they do not change the Discord role itself." },
  "已開放": { "zh-Hans": "已开放", "en": "Enabled" },
  "未開放": { "zh-Hans": "未开放", "en": "Not enabled" },
  "受保護": { "zh-Hans": "受保护", "en": "Protected" },
  "此項由系統保護，不能在此修改。": { "zh-Hans": "此项由系统保护，不能在此修改。", "en": "This permission is protected and cannot be changed here." },
  "沒有符合條件的權限。": { "zh-Hans": "没有符合条件的权限。", "en": "No permissions match your filters." },
  "選擇需要開放的功能，完成後按「保存變更」。": { "zh-Hans": "选择需要开放的功能，完成后按“保存更改”。", "en": "Choose the features this role should have, then select Save changes." },
  "有尚未保存的變更。保存後才會套用。": { "zh-Hans": "有尚未保存的更改。保存后才会应用。", "en": "You have unsaved changes. Save to apply them." },
  "目前有未保存的變更，切換身分組會放棄這些變更。是否繼續？": { "zh-Hans": "当前有未保存的更改，切换身份组会放弃这些更改。是否继续？", "en": "You have unsaved changes. Switching roles will discard them. Continue?" },
  "負責人": { "zh-Hans": "负责人", "en": "Assignee" },
  "建立者": { "zh-Hans": "创建者", "en": "Created by" },
  "截止日期": { "zh-Hans": "截止日期", "en": "Due date" },
  "尚未指派": { "zh-Hans": "尚未指派", "en": "Unassigned" },
  "不指定負責人": { "zh-Hans": "不指定负责人", "en": "No assignee" },
  "開始處理": { "zh-Hans": "开始处理", "en": "Start working" },
  "標記完成": { "zh-Hans": "标记完成", "en": "Mark complete" },
  "重新開啟": { "zh-Hans": "重新开启", "en": "Reopen" },
  "待處理": { "zh-Hans": "待处理", "en": "To do" },
  "處理中": { "zh-Hans": "处理中", "en": "In progress" },
  "已完成": { "zh-Hans": "已完成", "en": "Completed" },
  "全部任務": { "zh-Hans": "全部任务", "en": "All tasks" },
  "與我有關": { "zh-Hans": "与我有关", "en": "Assigned to me or created by me" },
  "顯示": { "zh-Hans": "显示", "en": "Show" },
  "搜尋標題、說明或負責人": { "zh-Hans": "搜索标题、说明或负责人", "en": "Search title, description or assignee" },
  "搜尋": { "zh-Hans": "搜索", "en": "Search" },
  "任務標題": { "zh-Hans": "任务标题", "en": "Task title" },
  "任務說明": { "zh-Hans": "任务说明", "en": "Task details" },
  "補充背景、要求或完成標準（可留空）": { "zh-Hans": "补充背景、要求或完成标准（可留空）", "en": "Add context, requirements or completion criteria (optional)" },
  "截止日期（可留空）": { "zh-Hans": "截止日期（可留空）", "en": "Due date (optional)" },
  "例如：整理新成員入職指引": { "zh-Hans": "例如：整理新成员入职指引", "en": "e.g. Prepare the new-starter guide" },
  "建立任務": { "zh-Hans": "创建任务", "en": "Create task" },
  "請輸入任務標題。": { "zh-Hans": "请输入任务标题。", "en": "Enter a task title." },
  "正在建立任務…": { "zh-Hans": "正在创建任务…", "en": "Creating task…" },
  "任務已建立。": { "zh-Hans": "任务已创建。", "en": "Task created." },
  "確定刪除這項任務？此操作不能復原。": { "zh-Hans": "确定删除这项任务？此操作无法撤销。", "en": "Delete this task? This action cannot be undone." },
  "沒有符合條件的任務。": { "zh-Hans": "没有符合条件的任务。", "en": "No tasks match your filters." },
  "目前沒有團隊任務，可以建立第一項任務。": { "zh-Hans": "目前没有团队任务，可以创建第一项任务。", "en": "There are no team tasks yet. Create the first one." },
  "查看團隊任務": { "zh-Hans": "查看团队任务", "en": "View team tasks" },
  "建立團隊任務權限": { "zh-Hans": "创建团队任务权限", "en": "Create team tasks" },
  "管理所有團隊任務": { "zh-Hans": "管理所有团队任务", "en": "Manage all team tasks" }
});

Object.assign(UI_TRANSLATIONS, {
  "進入工作區所需的基本權限。": { "zh-Hans": "进入工作区所需的基本权限。", "en": "Basic access required to enter the workspace." },
  "查看 Discord 伺服器概況及統計資料。": { "zh-Hans": "查看 Discord 服务器概况及统计数据。", "en": "View Discord server overview and statistics." },
  "查看名冊，以及修改工作人員資料。": { "zh-Hans": "查看名册，以及修改工作人员资料。", "en": "View the roster and edit staff details." },
  "新增、查看、修改及審核工作貢獻。": { "zh-Hans": "新增、查看、修改及审核工作贡献。", "en": "Create, view, edit and review contribution records." },
  "提交建議，以及審批或查看建議紀錄。": { "zh-Hans": "提交建议，以及审批或查看建议记录。", "en": "Submit suggestions, review them and view their history." },
  "建立投票、參與投票及管理投票狀態。": { "zh-Hans": "创建投票、参与投票及管理投票状态。", "en": "Create polls, vote and manage poll status." },
  "閱讀論壇、發送訊息及管理內容。": { "zh-Hans": "阅读论坛、发送消息及管理内容。", "en": "Read the forum, post messages and moderate content." },
  "查看管理操作及審計紀錄。": { "zh-Hans": "查看管理操作及审计记录。", "en": "View administrative actions and audit records." },
  "管理網站權限、登入工作階段及營運工具。": { "zh-Hans": "管理网站权限、登录会话及运营工具。", "en": "Manage website permissions, sessions and operations tools." },
  "查看、建立及管理團隊共同任務。": { "zh-Hans": "查看、创建及管理团队共同任务。", "en": "View, create and manage shared team tasks." },
  "共 ": { "zh-Hans": "共 ", "en": "Total: " },
  "全部任務": { "zh-Hans": "全部任务", "en": "All tasks" },
  "與我有關": { "zh-Hans": "与我有关", "en": "Related to me" },
  "任務標題": { "zh-Hans": "任务标题", "en": "Task title" },
  "任務說明": { "zh-Hans": "任务说明", "en": "Task details" },
  "截止日期（可留空）": { "zh-Hans": "截止日期（可留空）", "en": "Due date (optional)" },
  "負責人": { "zh-Hans": "负责人", "en": "Assignee" },
  "建立者": { "zh-Hans": "创建者", "en": "Created by" },
  "截止日期": { "zh-Hans": "截止日期", "en": "Due date" },
  "不指定負責人": { "zh-Hans": "不指定负责人", "en": "No assignee" },
  "顯示": { "zh-Hans": "显示", "en": "Show" },
  "搜尋": { "zh-Hans": "搜索", "en": "Search" },
  "建立任務": { "zh-Hans": "创建任务", "en": "Create task" },
  "已開放 ": { "zh-Hans": "已开放 ", "en": "Enabled " },
  "已開放": { "zh-Hans": "已开放", "en": "Enabled" },
  "未開放": { "zh-Hans": "未开放", "en": "Not enabled" },
  "受保護": { "zh-Hans": "受保护", "en": "Protected" },
  "只顯示已開放功能": { "zh-Hans": "只显示已开放功能", "en": "Show enabled only" },
  "搜尋功能": { "zh-Hans": "搜索功能", "en": "Search permissions" },
  "選擇 Discord 身分組": { "zh-Hans": "选择 Discord 身份组", "en": "Select Discord role" },
  "保存變更": { "zh-Hans": "保存更改", "en": "Save changes" },
});

Object.assign(UI_TRANSLATIONS, {"載入團隊任務中…":{"zh-Hans":"正在加载团队任务…","en":"Loading team tasks…"},"待處理":{"zh-Hans":"待处理","en":"To do"},"處理中":{"zh-Hans":"处理中","en":"In progress"},"已完成":{"zh-Hans":"已完成","en":"Completed"},"刪除":{"zh-Hans":"删除","en":"Delete"},"開始處理":{"zh-Hans":"开始处理","en":"Start working"},"標記完成":{"zh-Hans":"标记完成","en":"Mark complete"},"重新開啟":{"zh-Hans":"重新开启","en":"Reopen"},"共 ":{"zh-Hans":"共 ","en":"Total: "},"沒有符合條件的任務。":{"zh-Hans":"没有符合条件的任务。","en":"No tasks match your filters."},"目前沒有團隊任務，可以建立第一項任務。":{"zh-Hans":"目前没有团队任务，可以创建第一项任务。","en":"There are no team tasks yet. Create the first one."},"請輸入任務標題。":{"zh-Hans":"请输入任务标题。","en":"Enter a task title."},"正在建立任務…":{"zh-Hans":"正在创建任务…","en":"Creating task…"},"任務已建立。":{"zh-Hans":"任务已创建。","en":"Task created."},"確定刪除這項任務？此操作不能復原。":{"zh-Hans":"确定删除这项任务？此操作无法撤销。","en":"Delete this task? This action cannot be undone."}});

Object.assign(UI_TRANSLATIONS, {
  "選擇身分組後，可查看及調整它在網站內的功能權限。": { "zh-Hans": "选择身份组后，可查看及调整它在网站内的功能权限。", "en": "Select a role to review and adjust its website permissions." }
});

const UI_TRANSLATION_REVERSE = Object.create(null);
for (const [key, raw] of Object.entries(UI_TRANSLATIONS)) {
  const entry = Array.isArray(raw) ? { "zh-Hans": raw[0], en: raw[1] } : raw;
  if (entry?.["zh-Hans"]) UI_TRANSLATION_REVERSE[entry["zh-Hans"]] = key;
  if (entry?.en) UI_TRANSLATION_REVERSE[entry.en] = key;
}
UI_TRANSLATION_REVERSE["OVERVIEW"] = "總覽";
UI_TRANSLATION_REVERSE["WORKSPACE"] = "工作空間";

let activeLocale = "zh-Hant";

// 每個分頁獨立保存歡迎語索引；切換分頁時重新抽選，切換語言時沿用該分頁的抽選結果。
const WELCOME_GREETINGS = {
  "zh-Hant": [
    "歡迎回來，",
    "很高興再次見到你，",
    "今天也一起加油，",
    "歡迎回到工作空間，",
    "新的一天，繼續並肩努力，",
    "期待你今天的新進展，",
    "又見面了，",
    "今天的工作，就從這裡開始，",
    "新進度，從現在開始，",
    "每一步都算數，繼續向前，",
    "把想法化成行動吧，",
    "今天也保持好節奏，",
    "你的工作空間已準備就緒，",
    "先深呼吸，再開始今天的任務，",
    "讓今天的計劃逐步成真，",
    "回到熟悉的工作節奏，",
    "很高興你再次來到這裡，",
    "今天也為好點子留個位置，",
    "靈感與進度，都從這裡開始，",
    "繼續把重要的事做好，",
    "新的一頁，等你寫下，",
    "今天也值得有好表現，",
    "你的下一個好點子，可能就在這裡，",
    "一步一步，事情會越來越清晰，",
    "歡迎回來，接下來交給你發揮，",
    "準備好迎接新的進展，",
    "讓我們把今天過得更有效率，",
    "先從最重要的一件事開始，",
    "很高興再次與你同行，",
    "保持專注，也別忘了適時休息，",
    "工作進度，從這一刻接續，",
    "每一次回來，都是新的開始，",
    "讓好想法有地方落實，",
    "今天也一起完成值得驕傲的事，",
    "你的專屬工作空間已為你留好位置，",
    "慢慢來，重要的事情一步步完成，"
  ],
  "zh-Hans": [
    "欢迎回来，",
    "很高兴再次见到你，",
    "今天也一起加油，",
    "欢迎回到工作空间，",
    "新的一天，继续并肩努力，",
    "期待你今天的新进展，",
    "又见面了，",
    "今天的工作，就从这里开始，",
    "新进度，从现在开始，",
    "每一步都算数，继续向前，",
    "把想法化为行动吧，",
    "今天也保持好节奏，",
    "你的工作空间已准备就绪，",
    "先深呼吸，再开始今天的任务，",
    "让今天的计划逐步实现，",
    "回到熟悉的工作节奏，",
    "很高兴你再次来到这里，",
    "今天也为好点子留个位置，",
    "灵感与进度，都从这里开始，",
    "继续把重要的事做好，",
    "新的一页，等你写下，",
    "今天也值得有好表现，",
    "你的下一个好点子，可能就在这里，",
    "一步一步，事情会越来越清晰，",
    "欢迎回来，接下来交给你发挥，",
    "准备好迎接新的进展，",
    "让我们把今天过得更有效率，",
    "先从最重要的一件事开始，",
    "很高兴再次与你同行，",
    "保持专注，也别忘了适时休息，",
    "工作进度，从这一刻接续，",
    "每一次回来，都是新的开始，",
    "让好想法有地方落实，",
    "今天也一起完成值得骄傲的事，",
    "你的专属工作空间已为你留好位置，",
    "慢慢来，重要的事情一步步完成，"
  ],
  en: [
    "Welcome back, ",
    "Great to see you again, ",
    "Let's make today count, ",
    "Welcome to your workspace, ",
    "Another day, another chance to make progress, ",
    "Looking forward to what you'll accomplish, ",
    "Good to have you here, ",
    "Let's pick up where you left off, ",
    "Your next step starts here, ",
    "Small steps add up, ",
    "Time to turn ideas into action, ",
    "Here's to a focused day, ",
    "Your workspace is ready, ",
    "Take a breath and ease into the day, ",
    "Let's bring today's plans to life, ",
    "Back to a familiar rhythm, ",
    "Glad to have you with us again, ",
    "There's room for a fresh idea today, ",
    "Where ideas meet progress, ",
    "Let's keep the important things moving, ",
    "A fresh page is waiting, ",
    "Here's to making meaningful progress, ",
    "Your next good idea could start here, ",
    "One step at a time, things get clearer, ",
    "Welcome back, the next move is yours, ",
    "Ready for what's next, ",
    "Let's make today a little more productive, ",
    "Start with what matters most, ",
    "Good to be working alongside you, ",
    "Stay focused, and remember to take a break, ",
    "Let's continue right where things paused, ",
    "Every return is a fresh start, ",
    "Make space for good ideas, ",
    "Let's build something worth being proud of, ",
    "Your workspace has a place ready for you, ",
    "No rush; meaningful work takes one step at a time, "
  ]
};
const welcomeGreetingSelections = new Map();

function updateWelcomeGreeting(tab, reroll = true) {
  const greeting = $("#welcome-greeting");
  if (!greeting || !tab) return;
  const options = WELCOME_GREETINGS[activeLocale] || WELCOME_GREETINGS["zh-Hant"];
  let selected = welcomeGreetingSelections.get(tab);
  if (reroll || !Number.isInteger(selected)) {
    const previous = selected;
    selected = Math.floor(Math.random() * options.length);
    if (options.length > 1 && selected === previous) selected = (selected + 1) % options.length;
    welcomeGreetingSelections.set(tab, selected);
  }
  greeting.textContent = options[selected] || options[0];
}
Object.assign(UI_TRANSLATIONS, {
  "公告中心":{"zh-Hans":"公告中心","en":"Announcements"},
  "查看公告中心":{"zh-Hans":"查看公告中心","en":"View announcements"},
  "發布公告":{"zh-Hans":"发布公告","en":"Publish announcements"},
  "管理及封存所有公告":{"zh-Hans":"管理及封存所有公告","en":"Manage and archive all announcements"},
  "發布新公告":{"zh-Hans":"发布新公告","en":"Publish an announcement"},
  "公告標題":{"zh-Hans":"公告标题","en":"Announcement title"},
  "輸入清晰、易理解的標題":{"zh-Hans":"输入清晰、易理解的标题","en":"Enter a clear, descriptive title"},
  "輸入清晰、易理解的標題":{"zh-Hans":"输入清晰、易理解的标题","en":"Enter a clear, descriptive title"},
  "公告內容及需要團隊留意的事項":{"zh-Hans":"公告内容及需要团队留意的事项","en":"Announcement details and items the team should note"},
  "公告內容":{"zh-Hans":"公告内容","en":"Announcement content"},
  "公告內容及需要團隊留意的事項":{"zh-Hans":"公告内容及需要团队留意的事项","en":"Announcement details and points for the team to note"},
  "自動下架日期（可留空）":{"zh-Hans":"自动下架日期（可留空）","en":"Unpublish date (optional)"},
  "發布公告":{"zh-Hans":"发布公告","en":"Publish"},
  "查看團隊最新消息、重要安排及需要留意的事項。":{"zh-Hans":"查看团队最新消息、重要安排及需要留意的事项。","en":"Team updates, important arrangements and things to know."},
  "現行公告":{"zh-Hans":"当前公告","en":"Current"},
  "全部公告":{"zh-Hans":"全部公告","en":"All announcements"},
  "未讀公告":{"zh-Hans":"未读公告","en":"Unread"},
  "搜尋公告標題或內容":{"zh-Hans":"搜索公告标题或内容","en":"Search announcements"},
  "載入公告中…":{"zh-Hans":"正在加载公告…","en":"Loading announcements…"},
  "目前沒有公告。":{"zh-Hans":"目前没有公告。","en":"No announcements yet."},
  "尚未有符合條件的公告。":{"zh-Hans":"尚无符合条件的公告。","en":"No announcements match your filters."},
  "置頂":{"zh-Hans":"置顶","en":"Pinned"},
  "已讀":{"zh-Hans":"已读","en":"Read"},
  "未讀":{"zh-Hans":"未读","en":"Unread"},
  "已發布":{"zh-Hans":"已发布","en":"Published"},
  "草稿":{"zh-Hans":"草稿","en":"Draft"},
  "已封存":{"zh-Hans":"已封存","en":"Archived"},
  "已到期":{"zh-Hans":"已到期","en":"Expired"},
  "標記已讀":{"zh-Hans":"标记已读","en":"Mark as read"},
  "取消置頂":{"zh-Hans":"取消置顶","en":"Unpin"},
  "設為置頂":{"zh-Hans":"设为置顶","en":"Pin"},
  "封存公告":{"zh-Hans":"封存公告","en":"Archive"},
  "重新發布":{"zh-Hans":"重新发布","en":"Republish"},
  "公告已發布。":{"zh-Hans":"公告已发布。","en":"Announcement published."},
  "公告已更新。":{"zh-Hans":"公告已更新。","en":"Announcement updated."},
  "確定封存這則公告？":{"zh-Hans":"确定封存这则公告？","en":"Archive this announcement?"},
  "請輸入公告標題及內容。":{"zh-Hans":"请输入公告标题及内容。","en":"Enter an announcement title and content."},
  "正在發布公告…":{"zh-Hans":"正在发布公告…","en":"Publishing announcement…"},
  "公告已建立並發布。":{"zh-Hans":"公告已创建并发布。","en":"Announcement published successfully."},
  "公告發布失敗：":{"zh-Hans":"公告发布失败：","en":"Failed to publish: "},
  "儲存草稿":{"zh-Hans":"保存草稿","en":"Save draft"},
  "正在儲存草稿…":{"zh-Hans":"正在保存草稿…","en":"Saving draft…"},
  "公告草稿已儲存。":{"zh-Hans":"公告草稿已保存。","en":"Draft saved."}
});
Object.assign(UI_TRANSLATIONS, {"團隊行事曆":{"zh-Hans":"团队日历","en":"Team Calendar"},"查看團隊行事曆":{"zh-Hans":"查看团队日历","en":"View team calendar"},"建立行事曆項目":{"zh-Hans":"创建日历项目","en":"Create calendar events"},"管理團隊行事曆":{"zh-Hans":"管理团队日历","en":"Manage team calendar"},"集中查看會議、活動、期限及重要安排；工作人員可回覆出席意向。":{"zh-Hans":"集中查看会议、活动、期限及重要安排；工作人员可回复出席意向。","en":"A shared place for meetings, events, deadlines and important dates, with staff RSVPs."},"新增行事曆項目":{"zh-Hans":"新增日历项目","en":"Add calendar event"},"修改行事曆項目":{"zh-Hans":"修改日历项目","en":"Edit calendar event"},"新增項目":{"zh-Hans":"新增项目","en":"Add event"},"保存修改":{"zh-Hans":"保存修改","en":"Save changes"},"項目名稱":{"zh-Hans":"项目名称","en":"Event title"},"內容及備註":{"zh-Hans":"内容及备注","en":"Description and notes"},"日期":{"zh-Hans":"日期","en":"Date"},"類別":{"zh-Hans":"类别","en":"Category"},"開始時間（UTC+8）":{"zh-Hans":"开始时间（UTC+8）","en":"Start time (UTC+8)"},"結束時間（UTC+8）":{"zh-Hans":"结束时间（UTC+8）","en":"End time (UTC+8)"},"全日項目":{"zh-Hans":"全天项目","en":"All-day event"},"地點（可留空）":{"zh-Hans":"地点（可留空）","en":"Location (optional)"},"相關連結（可留空）":{"zh-Hans":"相关链接（可留空）","en":"Related link (optional)"},"例如：每月團隊會議":{"zh-Hans":"例如：每月团队会议","en":"e.g. Monthly team meeting"},"補充議程、準備事項或其他資訊（可留空）":{"zh-Hans":"补充议程、准备事项或其他信息（可留空）","en":"Agenda, preparation or other details (optional)"},"會議室、語音頻道或活動地點":{"zh-Hans":"会议室、语音频道或活动地点","en":"Meeting room, voice channel or venue"},"上一個月":{"zh-Hans":"上一个月","en":"Previous month"},"下一個月":{"zh-Hans":"下一个月","en":"Next month"},"今天":{"zh-Hans":"今天","en":"Today"},"全部項目":{"zh-Hans":"全部项目","en":"All events"},"即將舉行":{"zh-Hans":"即将举行","en":"Upcoming"},"過去項目":{"zh-Hans":"过去项目","en":"Past events"},"由我建立":{"zh-Hans":"由我创建","en":"Created by me"},"搜尋項目、地點或內容":{"zh-Hans":"搜索项目、地点或内容","en":"Search events, locations or details"},"這一天沒有符合條件的項目。":{"zh-Hans":"这一天没有符合条件的项目。","en":"No events match this day and filter."},"全日":{"zh-Hans":"全天","en":"All day"},"時間待定":{"zh-Hans":"时间待定","en":"Time to be confirmed"},"地點":{"zh-Hans":"地点","en":"Location"},"建立者":{"zh-Hans":"创建者","en":"Created by"},"出席":{"zh-Hans":"出席","en":"Going"},"未決定":{"zh-Hans":"未决定","en":"Maybe"},"不出席":{"zh-Hans":"不出席","en":"Not going"},"開啟相關連結":{"zh-Hans":"打开相关链接","en":"Open link"},"我的出席回覆":{"zh-Hans":"我的出席回复","en":"My RSVP"},"尚未回覆":{"zh-Hans":"尚未回复","en":"Not responded"},"參加":{"zh-Hans":"参加","en":"Going"},"不參加":{"zh-Hans":"不参加","en":"Not going"},"保存回覆":{"zh-Hans":"保存回复","en":"Save RSVP"},"修改":{"zh-Hans":"修改","en":"Edit"},"刪除":{"zh-Hans":"删除","en":"Delete"},"請先選擇出席回覆。":{"zh-Hans":"请先选择出席回复。","en":"Choose an RSVP response first."},"請填寫項目名稱及日期。":{"zh-Hans":"请填写项目名称及日期。","en":"Enter an event title and date."},"正在保存修改…":{"zh-Hans":"正在保存修改…","en":"Saving changes…"},"正在新增項目…":{"zh-Hans":"正在新增项目…","en":"Creating event…"},"行事曆已保存。":{"zh-Hans":"日历已保存。","en":"Calendar event saved."},"確定刪除這個行事曆項目？此操作不能復原。":{"zh-Hans":"确定删除这个日历项目？此操作不能撤销。","en":"Delete this calendar event? This cannot be undone."},"更新中…":{"zh-Hans":"更新中…","en":"Updating…"},"已更新":{"zh-Hans":"已更新","en":"Updated"},"更新失敗：":{"zh-Hans":"更新失败：","en":"Update failed: "},"會議":{"zh-Hans":"会议","en":"Meeting"},"活動":{"zh-Hans":"活动","en":"Event"},"期限":{"zh-Hans":"期限","en":"Deadline"},"其他":{"zh-Hans":"其他","en":"Other"},"取消修改":{"zh-Hans":"取消修改","en":"Cancel editing"},"活動連結必須是有效的 HTTP 或 HTTPS 網址。":{"zh-Hans":"活动链接必须是有效的 HTTP 或 HTTPS 网址。","en":"The event link must be a valid HTTP or HTTPS URL."},"活動日期格式不正確。":{"zh-Hans":"活动日期格式不正确。","en":"The event date is invalid."},"開始及結束時間不正確；結束時間必須晚於開始時間。":{"zh-Hans":"开始及结束时间不正确；结束时间必须晚于开始时间。","en":"Start/end time is invalid; the end must be after the start."},"沒有查看團隊行事曆的權限":{"zh-Hans":"没有查看团队日历的权限","en":"You do not have permission to view the team calendar."},"沒有建立行事曆項目的權限":{"zh-Hans":"没有创建日历项目的权限","en":"You do not have permission to create calendar events."},"沒有管理團隊行事曆的權限":{"zh-Hans":"没有管理团队日历的权限","en":"You do not have permission to manage the team calendar."}});
Object.assign(UI_TRANSLATIONS, {"地點（可留空）":{"zh-Hans":"地点（可留空）","en":"Location (optional)"},"相關連結（可留空）":{"zh-Hans":"相关链接（可留空）","en":"Related link (optional)"},"行事曆篩選":{"zh-Hans":"日历筛选","en":"Calendar filter"},"搜尋行事曆":{"zh-Hans":"搜索日历","en":"Search calendar"},"行事曆日期":{"zh-Hans":"日历日期","en":"Calendar date"}});
Object.assign(UI_TRANSLATIONS, {"WORKSPACE":{"zh-Hans":"工作空间","en":"WORKSPACE"},"載入行事曆中…":{"zh-Hans":"正在加载日历…","en":"Loading calendar…"},"https://…":{"zh-Hans":"https://…","en":"https://…"}});
Object.assign(UI_TRANSLATIONS, {"即將舉行的項目":{"zh-Hans":"即将举行的项目","en":"Upcoming events"},"過去的項目":{"zh-Hans":"过去的项目","en":"Past events"},"由我建立的項目":{"zh-Hans":"由我创建的项目","en":"Events created by me"},"行事曆項目":{"zh-Hans":"日历项目","en":"Calendar events"},"沒有符合條件的行事曆項目。":{"zh-Hans":"没有符合条件的日历项目。","en":"No calendar events match your filters."}});
Object.assign(UI_TRANSLATIONS, {
  "個人工作":{"zh-Hans":"个人工作","en":"My workspace"},
  "工作總覽":{"zh-Hans":"工作总览","en":"Workspace overview"},
  "你的工作重點":{"zh-Hans":"你的工作重点","en":"Your work at a glance"},
  "待辦任務、未讀公告及近期活動集中在這裡。":{"zh-Hans":"待办任务、未读公告及近期活动集中在这里。","en":"Your tasks, unread announcements and upcoming events in one place."},
  "更新總覽":{"zh-Hans":"更新总览","en":"Refresh overview"},
  "正在載入工作總覽…":{"zh-Hans":"正在加载工作总览…","en":"Loading workspace overview…"},
  "工作總覽已更新":{"zh-Hans":"工作总览已更新","en":"Workspace overview updated"},
  "工作總覽暫時無法載入：":{"zh-Hans":"工作总览暂时无法加载：","en":"Workspace overview unavailable: "},
  "工作摘要":{"zh-Hans":"工作摘要","en":"Work summary"},
  "待完成任務":{"zh-Hans":"待完成任务","en":"Open tasks"},
  "包括待處理及處理中":{"zh-Hans":"包括待处理及处理中","en":"To do and in progress"},
  "逾期任務":{"zh-Hans":"逾期任务","en":"Overdue tasks"},
  "需要優先跟進":{"zh-Hans":"需要优先跟进","en":"Needs attention"},
  "未讀公告":{"zh-Hans":"未读公告","en":"Unread announcements"},
  "尚未閱讀的已發布公告":{"zh-Hans":"尚未阅读的已发布公告","en":"Published announcements you have not read"},
  "未來兩週活動":{"zh-Hans":"未来两周活动","en":"Next 14 days"},
  "會議、活動及期限":{"zh-Hans":"会议、活动及期限","en":"Meetings, events and deadlines"},
  "我的待辦":{"zh-Hans":"我的待办","en":"My tasks"},
  "只顯示指派給你或由你建立的未完成任務。":{"zh-Hans":"只显示指派给你或由你创建的未完成任务。","en":"Only open tasks assigned to you or created by you."},
  "查看任務":{"zh-Hans":"查看任务","en":"View tasks"},
  "優先顯示置頂及最新公告。":{"zh-Hans":"优先显示置顶及最新公告。","en":"Pinned and latest announcements appear first."},
  "查看公告":{"zh-Hans":"查看公告","en":"View announcements"},
  "近期活動":{"zh-Hans":"近期活动","en":"Upcoming events"},
  "顯示今天起未來 14 日的行事曆項目。":{"zh-Hans":"显示今天起未来 14 天的日历项目。","en":"Calendar items from today through the next 14 days."},
  "查看行事曆":{"zh-Hans":"查看日历","en":"View calendar"},
  "逾期":{"zh-Hans":"逾期","en":"Overdue"},
  "今天到期":{"zh-Hans":"今天到期","en":"Due today"},
  "尚未設定期限":{"zh-Hans":"尚未设置期限","en":"No due date"},
  "目前沒有待辦任務。":{"zh-Hans":"目前没有待办任务。","en":"You have no open tasks."},
  "目前沒有未讀公告。":{"zh-Hans":"目前没有未读公告。","en":"You are all caught up on announcements."},
  "未來兩週沒有已安排的活動。":{"zh-Hans":"未来两周没有已安排的活动。","en":"No events are scheduled in the next 14 days."},
  "工作總覽同步時間":{"zh-Hans":"工作总览同步时间","en":"Overview synced"},
  "全日":{"zh-Hans":"全天","en":"All day"},
  "其他":{"zh-Hans":"其他","en":"Other"},
  "目前沒有開放可顯示的總覽項目。":{"zh-Hans":"目前没有开放可显示的总览项目。","en":"No overview sections are currently available for your account."}
});
Object.assign(UI_TRANSLATIONS, {
  "Discord 社群生命週期": {"zh-Hans":"Discord 社群生命周期","en":"Discord community lifecycle"},
  "只影響目前選擇的 Guild，不會刪除資料或影響同一組織的其他社群。": {"zh-Hans":"只影响当前选择的 Guild，不会删除数据或影响同一组织的其他社群。","en":"Affects only the selected Guild. It does not delete data or affect sibling communities in the organization."},
  "暫停會即時撤銷此社群的成員存取、遞增權限版本並暫停已啟用模組。為避免整個組織失去管理入口，最後一個啟用中的 Guild 不可暫停。重新啟用需要重新核實流程，不能直接反轉。": {"zh-Hans":"暂停会立即撤销此社群的成员访问、递增权限版本并暂停已启用模块。为避免整个组织失去管理入口，最后一个启用中的 Guild 不可暂停。重新启用需要重新核实流程，不能直接反转。","en":"Suspension revokes community member access, increments permission versions and suspends enabled modules. The last active Guild in an organization cannot be suspended. Re-enabling requires a separate reverification process."},
  "暫停目前 Discord 社群": {"zh-Hans":"暂停当前 Discord 社群","en":"Suspend this Discord community"}
});
const localeOriginals = new WeakMap();
const localeApplied = new WeakMap();
function translateUiText(value, locale = activeLocale) {
  const leading = value.match(/^\s*/)?.[0] || "";
  const trailing = value.match(/\s*$/)?.[0] || "";
  const core = value.slice(leading.length, value.length - trailing.length);
  if (!core) return value;
  const permissionSummary = /^已開放 (\d+) \/ (\d+) 項權限$/.exec(core);
  if (permissionSummary) return leading + (locale === "zh-Hans" ? `已开放 ${permissionSummary[1]} / ${permissionSummary[2]} 项权限` : locale === "en" ? `${permissionSummary[1]} / ${permissionSummary[2]} permissions enabled` : core) + trailing;
  const taskCount = /^共 (\d+) 項任務$/.exec(core);
  if (taskCount) return leading + (locale === "zh-Hans" ? `共 ${taskCount[1]} 项任务` : locale === "en" ? `${taskCount[1]} tasks total` : core) + trailing;
  if (/^正在更新最新紀錄…?$/.test(core)) return leading + (locale === "zh-Hans" ? "正在更新最新记录…" : locale === "en" ? "Updating latest records…" : "正在更新最新紀錄…") + trailing;
  if (/^正在更新日誌…?$/.test(core)) return leading + (locale === "zh-Hans" ? "正在更新日志…" : locale === "en" ? "Updating system logs…" : "正在更新日誌…") + trailing;
  const rosterSync = /^名冊同步：(.+?) · (同步處理中|等待下一頁同步|閒置|同步中|空閒|Idle)( · 上次錯誤：(.+))?$/.exec(core);
  if (rosterSync) {
    const status = translateUiText(rosterSync[2], locale);
    const error = rosterSync[4] ? " · " + (locale === "zh-Hans" ? "上次错误：" : locale === "en" ? "Last error: " : "上次錯誤：") + rosterSync[4] : "";
    return leading + (locale === "zh-Hans" ? "名册同步：" : locale === "en" ? "Roster sync: " : "名冊同步：") + rosterSync[1] + " · " + status + error + trailing;
  }
  const permissionsLoaded = /^已載入 (\d+) 項權限；保存後會記錄於後台審計日誌。$/.exec(core);
  if (permissionsLoaded) return leading + (locale === "zh-Hans"
    ? `已加载 ${permissionsLoaded[1]} 项权限；保存后会记录于后台审计日志。`
    : locale === "en"
      ? `Loaded ${permissionsLoaded[1]} permissions. Changes are recorded in the backend audit log when saved.`
      : core) + trailing;
  const permissionsSaved = /^保存成功；已更新 (\d+) 項權限。$/.exec(core);
  if (permissionsSaved) return leading + (locale === "zh-Hans"
    ? `保存成功；已更新 ${permissionsSaved[1]} 项权限。`
    : locale === "en"
      ? `Saved successfully; ${permissionsSaved[1]} permissions updated.`
      : core) + trailing;
  const staffContribution = /^貢獻\s+([+-]?\d+)\s+分$/.exec(core);
  if (staffContribution) return leading + (locale === "zh-Hans" ? `贡献 ${staffContribution[1]} 分` : locale === "en" ? `Contribution: ${staffContribution[1]} points` : core) + trailing;
  const opsSummary = /^符合目前條件：訪客 (\d+) · 登入用戶 (\d+) · 登入事件 (\d+) · 操作 (\d+) · 審計 (\d+) · 安全／錯誤 (\d+)$/.exec(core);
  if (opsSummary) return leading + (locale === "zh-Hans"
    ? `符合当前条件：访客 ${opsSummary[1]} · 登录用户 ${opsSummary[2]} · 登录事件 ${opsSummary[3]} · 操作 ${opsSummary[4]} · 审计 ${opsSummary[5]} · 安全／错误 ${opsSummary[6]}`
    : locale === "en"
      ? `Matching results: Visitors ${opsSummary[1]} · Signed-in users ${opsSummary[2]} · Login events ${opsSummary[3]} · Actions ${opsSummary[4]} · Audits ${opsSummary[5]} · Security / errors ${opsSummary[6]}`
      : core) + trailing;
  const forumCount = /^(顯示|显示|符合搜尋|符合搜索)：?\s*(\d+)\s*則$/.exec(core);
  if (forumCount) return leading + (locale === "zh-Hans" ? (forumCount[1] === "符合搜尋" || forumCount[1] === "符合搜索" ? "匹配搜索：" : "显示 ") : locale === "en" ? (forumCount[1] === "符合搜尋" || forumCount[1] === "符合搜索" ? "Matches: " : "Showing ") : (forumCount[1] === "符合搜尋" ? "符合搜尋：" : "顯示 ")) + forumCount[2] + (locale === "en" ? (Number(forumCount[2]) === 1 ? " message" : " messages") : " 則") + trailing;
  const itemCount = /^(\d+)\s*項$/.exec(core);
  if (itemCount) return leading + (locale === "zh-Hans" ? itemCount[1] + " 项" : locale === "en" ? itemCount[1] + (Number(itemCount[1]) === 1 ? " item" : " items") : core) + trailing;
  const recordNumber = /^(?:編號|编号|No\.) #?(\d+)$/.exec(core);
  if (recordNumber) return leading + (locale === "zh-Hans" ? `编号 #${recordNumber[1]}` : locale === "en" ? `No. #${recordNumber[1]}` : `編號 #${recordNumber[1]}`) + trailing;
  const pointsMatch = /^([+-]?\d+)\s*(?:分|points)(?:（無效）|\s*\(invalid\))?$/.exec(core);
  if (pointsMatch) {
    const invalid = /無效|invalid/.test(core);
    return leading + (locale === "zh-Hans" ? `${pointsMatch[1]} 分${invalid ? "（无效）" : ""}` : locale === "en" ? `${pointsMatch[1]} points${invalid ? " (invalid)" : ""}` : `${pointsMatch[1]} 分${invalid ? "（無效）" : ""}`) + trailing;
  }
  const createdMatch = /^(?:建立|创建|Created)[：:]?\s*(\d{4}-\d{2}-\d{2}\b.+)$/.exec(core);
  if (createdMatch) return leading + (locale === "zh-Hans" ? "创建：" : locale === "en" ? "Created: " : "建立：") + createdMatch[1] + trailing;
    const pollVotePercent = /^(\d+)\s*票\s*·\s*(\d+)%$/.exec(core);
  if (pollVotePercent) return leading + (locale === "zh-Hans" ? `${pollVotePercent[1]} 票 · ${pollVotePercent[2]}%` : locale === "en" ? `${pollVotePercent[1]} ${Number(pollVotePercent[1]) === 1 ? "vote" : "votes"} · ${pollVotePercent[2]}%` : core) + trailing;
  const permissionSaveConfirm = /^確定保存「(.+)」的(?:全部網站權限？此變更會影響該身分組成員的下一次請求。|網站權限變更？)$/.exec(core);
  if (permissionSaveConfirm) {
    const roleTitle = permissionSaveConfirm[1];
    return leading + (locale === "zh-Hans"
      ? `确定保存「${roleTitle}」的网站权限变更？`
      : locale === "en"
        ? `Save website permission changes for “${roleTitle}”?`
        : core) + trailing;
  }
  const revokedSessions = /^已撤銷 (\d+) 個登入工作階段。$/.exec(core);
  if (revokedSessions) return leading + (locale === "zh-Hans" ? `已撤销 ${revokedSessions[1]} 个登录会话。` : locale === "en" ? `Revoked ${revokedSessions[1]} login sessions.` : core) + trailing;
  const pollStatusConfirm = /^確定將投票設定為「(.+)」？$/.exec(core);
  if (pollStatusConfirm) {
    const status = translateUiText(pollStatusConfirm[1], locale);
    return leading + (locale === "zh-Hans" ? `确定将投票设置为「${status}」？` : locale === "en" ? `Set this poll to “${status}”?` : `確定將投票設定為「${status}」？`) + trailing;
  }
  const pageMatch = /^第 (\d+) \/ (\d+) 頁 · 共 (\d+) 項$/.exec(core);
  if (pageMatch) return leading + (locale === "zh-Hans" ? `第 ${pageMatch[1]} / ${pageMatch[2]} 页 · 共 ${pageMatch[3]} 项` : locale === "en" ? `Page ${pageMatch[1]} of ${pageMatch[2]} · ${pageMatch[3]} items` : core) + trailing;
  const singlePageMatch = /^第 (\d+) 頁$/.exec(core);
  if (singlePageMatch) return leading + (locale === "zh-Hans" ? `第 ${singlePageMatch[1]} 页` : locale === "en" ? `Page ${singlePageMatch[1]}` : core) + trailing;
  const countMatch = /^共 (\d+) 項$/.exec(core);
  if (countMatch) return leading + (locale === "zh-Hans" ? `共 ${countMatch[1]} 项` : locale === "en" ? `${countMatch[1]} items` : core) + trailing;
  const prefixedLabel = /^(回退原因|退回原因|回退者|退回者|Return reason|Returned by|審核者|审核者|Reviewer|提交者|Submitted by|總票數|总票数|Total votes|票數|票数|Votes|開始|开始|Starts|結束|结束|Ends)[：:]\s*(.*)$/.exec(core);
  if (prefixedLabel) {
    const labels = {
      "回退原因":["退回原因","Return reason"],"退回原因":["退回原因","Return reason"],"Return reason":["退回原因","Return reason"],
      "回退者":["退回者","Returned by"],"退回者":["退回者","Returned by"],"Returned by":["退回者","Returned by"],
      "審核者":["审核者","Reviewer"],"审核者":["审核者","Reviewer"],"Reviewer":["审核者","Reviewer"],
      "提交者":["提交者","Submitted by"],"Submitted by":["提交者","Submitted by"],
      "總票數":["总票数","Total votes"],"总票数":["总票数","Total votes"],"Total votes":["总票数","Total votes"],"票數":["票数","Votes"],"票数":["票数","Votes"],"Votes":["票数","Votes"],
      "開始":["开始","Starts"],"开始":["开始","Starts"],"Starts":["开始","Starts"],
      "結束":["结束","Ends"],"结束":["结束","Ends"],"Ends":["结束","Ends"]
    };
    const pair = labels[prefixedLabel[1]];
    return leading + (locale === "zh-Hans" ? pair[0] : locale === "en" ? pair[1] : prefixedLabel[1]) + (locale === "en" ? ": " : "：") + prefixedLabel[2] + trailing;
  }
  const entryFor = entry => Array.isArray(entry) ? { "zh-Hans": entry[0], en: entry[1] } : entry;
  const key = UI_TRANSLATIONS[core] ? core : UI_TRANSLATION_REVERSE[core];
  if (key) {
    const entry = entryFor(UI_TRANSLATIONS[key]);
    return leading + (locale === "zh-Hant" ? key : (entry?.[locale] || key)) + trailing;
  }
  const labelOnly = {"類別":"Category","类别":"Category","退回原因":"Return reason","回退原因":"Return reason","退回者":"Returned by","回退者":"Returned by"};
  if (locale === "en" && labelOnly[core]) return leading + labelOnly[core] + trailing;
  if (locale === "zh-Hans" && labelOnly[core]) return leading + ({"類別":"类别","类别":"类别","退回原因":"退回原因","回退原因":"退回原因","退回者":"退回者","回退者":"退回者"}[core]) + trailing;
  const categoryMatch = /^(類別|类别|Category)[：:]?\s*(.+)$/.exec(core);
  if (categoryMatch) {
    const category = translateUiText(categoryMatch[2], locale);
    return leading + (locale === "zh-Hans" ? "类别：" : locale === "en" ? "Category: " : "類別：") + (category !== categoryMatch[2] ? category : categoryMatch[2]) + trailing;
  }
  return value;
}
function isProtectedLocaleNode(node) {
  return !!node?.parentElement?.closest("script,style,textarea,input,code,pre,[data-locale-protect],.contribution-description,.contribution-category-value,.return-reason-value,.suggestion-title-value,.suggestion-description-value,.suggestion-submitter-value,.forum-message-content,.poll-title-value,.poll-description-value,.poll-option-value,.forum-author-name b,.contribution-record-person,.staff-name-line b,.user-menu-identity b,.staff-discord-id,.contribution-record-discord-id,.discord-role-badge code");
}
function queueLocaleNode(node) {
  if (!node || !node.isConnected || isProtectedLocaleNode(node)) return;
  const original = localeOriginals.get(node) ?? node.nodeValue;
  if (!original?.trim()) return;
  const translated = translateUiText(original, activeLocale);
  localeApplied.set(node, translated);
  if (node.nodeValue !== translated) node.nodeValue = translated;
}
function translateUiSubtree(root) {
  const force = arguments[1]?.force === true;
  if (!root) return;
  const translateTextNode = node => {
    if (isProtectedLocaleNode(node)) return;
    const lastApplied = localeApplied.get(node);
    if (force) {
      const original = localeOriginals.get(node) ?? node.nodeValue;
      localeOriginals.set(node, original);
      if (node.nodeValue !== original) node.nodeValue = original;
      localeApplied.set(node, original);
    } else {
      if (lastApplied !== undefined && node.nodeValue === lastApplied) return;
      if (!localeOriginals.has(node) || node.nodeValue !== lastApplied) localeOriginals.set(node, node.nodeValue);
    }
    queueLocaleNode(node);
  };
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root);
    return;
  }

  // A single TreeWalker pass handles both first-time translation and language changes.
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateTextNode(walker.currentNode);

  const translateAttributes = el => {
    for (const attr of ["placeholder","title","aria-label","data-title"]) {
      const value = el.getAttribute?.(attr);
      if (!value) continue;
      const next = translateUiText(value);
      if (next !== value) el.setAttribute(attr, next);
    }
  };
  if (root.nodeType === Node.ELEMENT_NODE) {
    translateAttributes(root);
    for (const el of root.querySelectorAll("*")) translateAttributes(el);
  }
}
function refreshRecordCacheLabels() {
  document.querySelectorAll(".records[data-cache-state]").forEach(list => {
    list.dataset.cacheLabel = list.dataset.cacheState === "offline"
      ? translateUiText("目前顯示離線快取資料；更新失敗。")
      : translateUiText("正在更新最新紀錄…");
  });
}

function applyUiLocale(locale) {
  activeLocale = ["zh-Hant","zh-Hans","en"].includes(locale) ? locale : "zh-Hant";
  document.documentElement.lang = activeLocale;
  try { localStorage.setItem("ng-language",activeLocale); } catch {}
  translateUiSubtree(document.documentElement, { force: true });
  refreshRecordCacheLabels();
  window.teamCalendar?.render?.();
  if (workspaceOverviewData) renderWorkspaceOverview();
  const picker = document.querySelector("#user-menu-language");
  if (picker) picker.value = activeLocale;
  const publicPicker = document.querySelector("#public-ui-language");
  if (publicPicker) publicPicker.value = activeLocale;
  const activeTab = document.querySelector(".tab.active")?.dataset.tab;
  if (activeTab) updateWelcomeGreeting(activeTab, false);
}

const guildAvatarStorageKey = "ng-discord-guild-avatar-v1";
const guildAvatarCheckIntervalMs = 12 * 60 * 60 * 1000;

function renderGuildAvatar(iconUrl) {
  const target = $("#guild-avatar");
  if (!target) return false;
  if (!iconUrl) {
    target.classList.remove("has-guild-avatar");
    target.textContent = "夜";
    return true;
  }
  let parsed;
  try { parsed = new URL(iconUrl); } catch { return false; }
  if (parsed.protocol !== "https:" || parsed.hostname !== "cdn.discordapp.com" ||
      !parsed.pathname.startsWith("/icons/")) return false;
  const img = document.createElement("img");
  img.alt = "Discord server icon";
  img.referrerPolicy = "no-referrer";
  img.decoding = "async";
  img.addEventListener("error", () => {
    if (target.firstElementChild !== img) return;
    target.classList.remove("has-guild-avatar");
    target.textContent = "夜";
    try { localStorage.removeItem(guildAvatarStorageKey); } catch {}
  }, { once: true });
  img.src = parsed.href;
  target.replaceChildren(img);
  target.classList.add("has-guild-avatar");
  return true;
}

function loadGuildAvatar() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(guildAvatarStorageKey) || "null");
  } catch {}
  if (saved && typeof saved === "object" && typeof saved.iconUrl === "string") {
    renderGuildAvatar(saved.iconUrl);
  }
  const checkedAt = Number(saved?.checkedAt || 0);
  const cacheAge = Date.now() - checkedAt;
  if (checkedAt > 0 && cacheAge >= 0 && cacheAge < guildAvatarCheckIntervalMs) return;
  fetch("/public/guild-icon", { method: "GET", credentials: "omit" })
    .then(response => {
      if (!response.ok) throw new Error("Guild icon lookup failed");
      return response.json();
    })
    .then(data => {
      const iconUrl = typeof data?.iconUrl === "string" ? data.iconUrl : null;
      const iconHash = typeof data?.iconHash === "string" ? data.iconHash : null;
      const savedUrl = typeof saved?.iconUrl === "string" ? saved.iconUrl : null;
      const savedHash = typeof saved?.iconHash === "string" ? saved.iconHash : null;
      if (iconUrl && (iconHash !== savedHash || iconUrl !== savedUrl)) {
        if (!renderGuildAvatar(iconUrl)) throw new Error("Invalid guild icon URL");
      } else if (!iconUrl && savedUrl) {
        renderGuildAvatar(null);
      }
      try {
        localStorage.setItem(guildAvatarStorageKey, JSON.stringify({
          iconUrl, iconHash, checkedAt: Date.now()
        }));
      } catch {}
    })
    .catch(() => {
      // Discord 暫時不可用時保留已快取頭像，不阻塞登入頁。
    });
}

function bindUiLocale() {
  let saved = "zh-Hant";
  try { saved = localStorage.getItem("ng-language") || "zh-Hant"; } catch {}
  applyUiLocale(saved);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") {
        const node = record.target;
        if (node.nodeValue !== localeApplied.get(node)) {
          localeOriginals.set(node, node.nodeValue);
          queueLocaleNode(node);
        }
      }
      for (const node of record.addedNodes || []) {
        if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) translateUiSubtree(node);
      }
    }
  });
  observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  document.addEventListener("change",event=>{
    if(event.target?.id==="user-menu-language" || event.target?.id==="public-ui-language") applyUiLocale(event.target.value);
  });
}

const PLATFORM_PERMISSION_CATALOG = Object.freeze([
  ["modules.view", "查看模組設定", "允許查看社群已啟用的模組。"],
  ["modules.manage", "管理模組", "允許管理獲授權的社群模組。"],
  ["permissions.view", "查看權限設定", "允許查看社群 Discord 身分組及權限。"],
  ["staff.view", "查看工作人員", "允許查看社群工作人員資料。"],
  ["staff.sync", "同步工作人員", "允許觸發工作人員資料同步。"],
  ["support.tickets.manage", "管理支援案件", "允許管理支援案件模組內的案件。"]
]);
Object.assign(UI_TRANSLATIONS, {
  "社群成員存取": {"zh-Hans":"社群成员访问","en":"Community member access"},
  "授權前會向 Discord 核實使用者確實仍在目前社群；暫停存取不會踢出 Discord 伺服器。": {"zh-Hans":"授权前会向 Discord 核实用户确实仍在当前社群；暂停访问不会将用户踢出 Discord 服务器。","en":"Discord membership is verified before access is granted. Suspending access does not remove the person from the Discord server."},
  "Discord 使用者 ID": {"zh-Hans":"Discord 用户 ID","en":"Discord user ID"},
  "核實並授予存取權": {"zh-Hans":"核实并授予访问权","en":"Verify and grant access"},
  "載入社群成員中…": {"zh-Hans":"正在加载社群成员…","en":"Loading community members…"},
  "輸入 Discord User ID": {"zh-Hans":"输入 Discord User ID","en":"Enter Discord user ID"},
  "確定暫停此成員在目前社群的平台存取權？這不會將他／她踢出 Discord 伺服器。": {"zh-Hans":"确定暂停此成员在当前社群的平台访问权？这不会将他／她踢出 Discord 服务器。","en":"Suspend this member's platform access to the current community? This will not remove them from the Discord server."},
  "此社群尚未授權其他成員。輸入 Discord 使用者 ID 後，可核實並授予存取權。": {"zh-Hans":"此社群尚未授权其他成员。输入 Discord 用户 ID 后，可核实并授予访问权。","en":"No other members have access to this community yet. Enter a Discord user ID to verify and grant access."},
  "有效": {"zh-Hans":"有效","en":"Active"},
  "已暫停": {"zh-Hans":"已暂停","en":"Suspended"},
  "已移除": {"zh-Hans":"已移除","en":"Removed"},
  "組織擁有人": {"zh-Hans":"组织所有者","en":"Organization owner"},
  "組織管理員": {"zh-Hans":"组织管理员","en":"Organization admin"},
  "組織成員": {"zh-Hans":"组织成员","en":"Organization member"},
  "尚未核實": {"zh-Hans":"尚未核实","en":"Not yet verified"},
  "身分組核實": {"zh-Hans":"身份组核实","en":"Role verification"},
  "暫停存取": {"zh-Hans":"暂停访问","en":"Suspend access"},
  "重新核實及恢復": {"zh-Hans":"重新核实并恢复","en":"Re-verify and restore"},
  "組織存取已暫停": {"zh-Hans":"组织访问已暂停","en":"Organization access suspended"},
  "請輸入有效的 17 至 20 位 Discord 使用者 ID。": {"zh-Hans":"请输入有效的 17 至 20 位 Discord 用户 ID。","en":"Enter a valid 17–20 digit Discord user ID."},
  "正在向 Discord 核實成員身分…": {"zh-Hans":"正在向 Discord 核实成员身份…","en":"Verifying membership with Discord…"},
  "已核實 Discord 成員並授予此社群存取權；同步到 Bot 後即可使用已啟用模組。": {"zh-Hans":"已核实 Discord 成员并授予此社群访问权；同步到 Bot 后即可使用已启用模块。","en":"Discord membership verified and community access granted. Enabled modules become available after the Bot syncs."},
  "授權未完成：": {"zh-Hans":"授权未完成：","en":"Access was not granted: "},
  "正在暫停成員存取…": {"zh-Hans":"正在暂停成员访问…","en":"Suspending member access…"},
  "正在重新核實並恢復成員存取…": {"zh-Hans":"正在重新核实并恢复成员访问…","en":"Re-verifying and restoring member access…"},
  "已暫停此社群的成員存取權。": {"zh-Hans":"已暂停此社群的成员访问权。","en":"Community access has been suspended for this member."},
  "已向 Discord 重新核實並恢復此社群的存取權。": {"zh-Hans":"已向 Discord 重新核实并恢复此社群的访问权。","en":"Discord membership re-verified and community access restored."},
  "成員存取更新失敗：": {"zh-Hans":"成员访问更新失败：","en":"Failed to update member access: "},
  "載入成員失敗：": {"zh-Hans":"加载成员失败：","en":"Failed to load members: "},
  "第": {"zh-Hans":"第","en":"Page "},
  "頁": {"zh-Hans":"页","en":""},
  "組織成員": {"zh-Hans":"组织成员","en":"Organization member"},
  "組織管理員": {"zh-Hans":"组织管理员","en":"Organization admin"},
  "組織擁有人": {"zh-Hans":"组织所有者","en":"Organization owner"},
  "有效": {"zh-Hans":"有效","en":"Active"},
  "已暫停": {"zh-Hans":"已暂停","en":"Suspended"},
  "已移除": {"zh-Hans":"已移除","en":"Removed"},
  "恢復組織存取": {"zh-Hans":"恢复组织访问","en":"Restore organization access"},
  "組織存取已恢復；各社群仍須重新核實。": {"zh-Hans":"组织访问已恢复；各社群仍须重新核实。","en":"Organization access restored; each community still requires re-verification."},
  "確定恢復此成員的整個組織存取權？所有社群存取仍會保持暫停，直至逐一重新核實。": {"zh-Hans":"确定恢复此成员的整个组织访问权？所有社群访问仍会保持暂停，直至逐一重新核实。","en":"Restore this member's organization-wide access? All community access remains suspended until re-verified individually."},
  "正在恢復組織存取…": {"zh-Hans":"正在恢复组织访问…","en":"Restoring organization access…"},
  "組織存取恢復失敗：": {"zh-Hans":"组织访问恢复失败：","en":"Failed to restore organization access: "},
  "組織成員清單載入失敗：": {"zh-Hans":"组织成员列表加载失败：","en":"Failed to load organization members: "},
  "個社群": {"zh-Hans":"个社群","en":" communities"},
  "目前沒有組織成員。": {"zh-Hans":"目前没有组织成员。","en":"No organization members found."},
  "組織成員及復權": {"zh-Hans":"组织成员及恢复访问","en":"Organization members and recovery"},
  "管理整個組織的存取資格。恢復組織資格不會自動重新開通任何社群；每個社群仍須重新核實 Discord 成員身分。": {"zh-Hans":"管理整个组织的访问资格。恢复组织资格不会自动重新开通任何社群；每个社群仍须重新核实 Discord 成员身份。","en":"Manage organization-wide access. Restoring an organization does not reactivate any community; each community must independently re-verify Discord membership."},
  "重新載入": {"zh-Hans":"重新加载","en":"Reload"},
  "載入組織成員中…": {"zh-Hans":"正在加载组织成员…","en":"Loading organization members…"},
  "載入更多成員": {"zh-Hans":"加载更多成员","en":"Load more members"}
});

let platformAdminLoaded = false;
let platformAdminBusy = false;
let platformAdminTenants = [];
let platformAdminContext = null;
let platformAdminRoles = [];
let platformAdminModules = null;
let platformAdminSelectedRoleId = "";
let platformAdminRoleDraft = {};
let platformAdminRoleDirty = false;
let platformAuditCursorStack = [null];
let platformAuditPageIndex = 0;
let platformAuditHasNext = false;
let platformAdminMembers = [];
let platformOrganizationMembers = [];
let platformOrganizationMemberCursor = null;
let platformOrganizationMemberHasNext = false;
let platformOrganizationMemberLoading = false;
let platformMemberCursorStack = [null];
let platformMemberPageIndex = 0;
let platformMemberHasNext = false;



let currentStaff = null;
let staffCache = [];
let contributionPage = 1;
const contributionDetailCache = new Map();
const contributionDetailCacheTtlMs = 30000;
let contributionRecords = [];
let staffRoleOptions = [];
let permissions = new Set();
let realPermissions = new Set();
let simulationActive = false;
let simulatorData = null;
let simulatedPermissions = new Set();
const opsLogsPages = { visitors:1, users:1, logins:1, activities:1, audits:1, security:1 };
const opsLogsFilters = { q:"", discordId:"", eventType:"", from:"", to:"" };
let opsLogsRequestController = null;
let opsLogsRequestSequence = 0;
let opsMonitoringCache = null;
let opsMonitoringCacheAt = 0;
let opsMonitoringRequest = null;
let forumRefreshTimer = null;
let forumRefreshCount = 0;
let forumRefreshInFlight = false;
let forumLoadRequestSequence = 0;
let permissionManagementData = null;
let permissionDraftRoleId = null;
let permissionDraftGrants = {};
let permissionDraftOriginal = {};
let teamTasksData = { tasks: [], staff: [] };
let teamTasksFilter = "all";
let editingContributionId = null;

async function api(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  if (simulationActive && method !== "GET") {
    throw new Error("權限模擬模式只供檢視，已封鎖所有寫入操作。請先退出模擬模式。");
  }
  const startedAt = performance.now();
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  recordApiPerformance(path, method, res, performance.now() - startedAt);
  if (!res.ok) {
    const error = new Error(data.error || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

const apiPerformanceSamples = [];
const apiPerformanceSampleLimit = 80;

function parseServerTiming(header) {
  const app = /(?:^|,)\s*app;dur=([\d.]+)/i.exec(header || "");
  const d1 = /(?:^|,)\s*d1;dur=([\d.]+)/i.exec(header || "");
  const desc = /desc="(\d+)\s+calls\/(\d+)\s+statements(?:;\s*(\d+)\s+pending)?"/i.exec(header || "");
  return {
    appMs: app ? Number(app[1]) : null,
    d1Ms: d1 ? Number(d1[1]) : null,
    d1Calls: desc ? Number(desc[1]) : null,
    d1Statements: desc ? Number(desc[2]) : null,
    d1Pending: desc ? Number(desc[3] || 0) : null
  };
}

function recordApiPerformance(path, method, response, clientMs) {
  let route = String(path || "");
  try { route = new URL(route, window.location.href).pathname; } catch { route = "/unknown"; }
  if (!route.startsWith("/api/")) return;
  route = route.replace(/\/\d+(?=\/|$)/g, "/:id");
  const timing = parseServerTiming(response.headers.get("Server-Timing") || "");
  apiPerformanceSamples.push({
    route,
    method,
    status: response.status,
    clientMs: Math.max(0, Number(clientMs) || 0),
    ...timing,
    at: Date.now()
  });
  if (apiPerformanceSamples.length > apiPerformanceSampleLimit) apiPerformanceSamples.shift();
  if (can("permissions.manage") && isOpsPerformanceVisible()) renderOpsPerformance();
}

function isOpsPerformanceVisible() {
  const panel = $("#ops-logs-panel");
  const disclosure = $("#ops-performance-disclosure");
  return !!(panel && !panel.hidden && disclosure?.open);
}

function renderOpsPerformance() {
  if (!can("permissions.manage") || !isOpsPerformanceVisible()) return;
  const rows = $("#ops-performance-rows");
  const summary = $("#ops-performance-summary");
  const page = $("#ops-performance-page");
  if (!rows || !summary || !page) return;

  const samples = [...apiPerformanceSamples].reverse();
  const average = key => {
    const values = samples.map(item => item[key]).filter(Number.isFinite);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  const fmt = value => Number.isFinite(value) ? `${value.toFixed(1)} ms` : "尚無資料";
  const navigation = performance.getEntriesByType("navigation")[0];
  const domReady = navigation && navigation.domContentLoadedEventEnd > 0
    ? navigation.domContentLoadedEventEnd - navigation.startTime : null;
  const loaded = navigation && navigation.loadEventEnd > 0
    ? navigation.loadEventEnd - navigation.startTime : null;

  summary.innerHTML = [
    ["已量度 API", String(samples.length)],
    ["平均瀏覽器耗時", fmt(average("clientMs"))],
    ["平均 Worker 耗時", fmt(average("appMs"))],
    ["平均 D1 耗時", fmt(average("d1Ms"))]
  ].map(([label, value]) =>
    `<div class="ops-performance-metric"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`
  ).join("");

  page.textContent = `本頁 DOM 完成：${fmt(domReady)} · 完整載入：${fmt(loaded)} · 最近最多保留 ${apiPerformanceSampleLimit} 次 API 請求`;
  rows.innerHTML = samples.length ? samples.slice(0, 20).map(item => {
    const route = escapeHtml(item.route);
    const d1 = item.d1Ms === null ? "未提供" : fmt(item.d1Ms);
    const db = item.d1Calls === null ? "未提供" : `${item.d1Calls} 次／${item.d1Statements} statements${item.d1Pending ? `（${item.d1Pending} 項未完成）` : ""}`;
    return `<tr><td><code>${route}</code><small>${escapeHtml(item.method)} · HTTP ${item.status}</small></td><td>${fmt(item.clientMs)}</td><td>${fmt(item.appMs)}</td><td>${d1}</td><td>${escapeHtml(db)}</td></tr>`;
  }).join("") : '<tr><td colspan="5" class="muted">尚未量度 API 請求。使用後台各頁面後，數據會自動出現。</td></tr>';
}

function clearOpsPerformance() {
  if (!can("permissions.manage")) return;
  apiPerformanceSamples.length = 0;
  renderOpsPerformance();
}

function can(permission) {
  return permissions.has(permission);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  }[c]));
}

function avatar(staff) {
  const name = staff.globalName || staff.username || "?";
  return staff.avatar
    ? `<div class="avatar"><img src="${escapeHtml(staff.avatar)}" alt="" loading="lazy" decoding="async"></div>`
    : `<div class="avatar">${escapeHtml(name.slice(0, 1).toUpperCase())}</div>`;
}

function roleBadgeMarkup(roleIds, fallbackTitle = "") {
  const ids = Array.isArray(roleIds) ? roleIds.map(String) : [];
  const highestRole = ids
    .map(id => staffRoleOptions.find(role => String(role.id) === id))
    .filter(Boolean)
    .sort((a, b) => Number(b.rank || 0) - Number(a.rank || 0))[0];
  const title = String(fallbackTitle || "").trim();
  const role = highestRole || (title ? { title, color: null } : null);
  if (!role) return "";
  const color = /^#[0-9a-f]{6}$/i.test(String(role.color || "")) ? role.color : "";
  const style = color ? ' style="--role-color:' + color + '"' : "";
  return '<span class="discord-role-badges"><span class="discord-role-badge"' + style + '>' + escapeHtml(translateUiText(role.title)) + '</span></span>';
}

function closeNavigation(restoreFocus = false) {
  if (window.staffHubNavigation) {
    window.staffHubNavigation.close({ restoreFocus });
    return;
  }
  const dialog = $("#navigation-backdrop");
  if (dialog?.open) dialog.close();
}

function openNavigation() {
  if (window.staffHubNavigation) {
    window.staffHubNavigation.open();
    return;
  }
  const dialog = $("#navigation-backdrop");
  if (dialog && !dialog.open) dialog.showModal();
}

const DASHBOARD_TABS = new Set(["workspace-home","notifications","staff","contributions","tasks","calendar","announcements","suggestions","polls","forum","guide","ops-logs","simulator","sessions","permissions","guild-analytics","platform-admin"]);
const DASHBOARD_TAB_PERMISSIONS = Object.freeze({
  staff: "staff.view", contributions: "contributions.view", tasks: "tasks.view", calendar: "calendar.view", announcements: "announcements.view", suggestions: ["suggestions.view", "suggestions.create"],
  polls: "polls.view", forum: "forum.view", "guild-analytics": "guild.analytics.view",
  "ops-logs": "permissions.manage", simulator: "permissions.manage",
  sessions: "permissions.manage", permissions: "permissions.manage"
});

function canViewDashboardTab(tab) {
  const required = DASHBOARD_TAB_PERMISSIONS[tab];
  if (Array.isArray(required)) return required.some(permission => can(permission));
  return !required || can(required);
}

function getSavedDashboardTab() {
  try {
    const saved = sessionStorage.getItem("ng-dashboard-tab");
    if (DASHBOARD_TABS.has(saved)) return saved;
  } catch {}
  return "workspace-home";
}

function applyTabView(tab) {
  document.querySelectorAll(".tab").forEach(button => {
    const active = button.dataset.tab === tab;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  $("#workspace-home-panel").hidden = tab !== "workspace-home";
  $("#notifications-panel").hidden = tab !== "notifications";
  $("#staff-panel").hidden = tab !== "staff";
  $("#contributions-panel").hidden = tab !== "contributions";
  $("#tasks-panel").hidden = tab !== "tasks";
  $("#calendar-panel").hidden = tab !== "calendar";
  $("#announcements-panel").hidden = tab !== "announcements";
  $("#suggestions-panel").hidden = tab !== "suggestions";
  $("#polls-panel").hidden = tab !== "polls";
  $("#forum-panel").hidden = tab !== "forum";
  $("#guide-panel").hidden = tab !== "guide";
  $("#permissions-panel").hidden = tab !== "permissions";
  $("#guild-analytics-panel").hidden = tab !== "guild-analytics";
  $("#simulator-panel").hidden = tab !== "simulator";
  $("#ops-logs-panel").hidden = tab !== "ops-logs";
  $("#sessions-panel").hidden = tab !== "sessions";
  $("#platform-admin-panel").hidden = tab !== "platform-admin";
  const selected = document.querySelector(`.channel-link[data-tab="${tab}"]`);
  if (selected) {
    const category = selected.closest(".nav-category")?.querySelector("h3")?.textContent.trim() || "";
    const pageTitle = selected.dataset.title || selected.textContent.trim();
    $("#dashboard-page-category").textContent = translateUiText(category);
    $("#dashboard-page-heading").textContent = translateUiText(pageTitle);
  }
}

function switchTab(tab) {
  if (!DASHBOARD_TABS.has(tab) || !canViewDashboardTab(tab)) {
    tab = "guide";
  }
  try { sessionStorage.setItem("ng-dashboard-tab", tab); } catch {}
  applyTabView(tab);
  updateWelcomeGreeting(tab, true);
  closeNavigation();
  if (tab !== "forum" && forumRefreshTimer) { clearInterval(forumRefreshTimer); forumRefreshTimer = null; forumRefreshCount = 0; }
  if (tab !== "ops-logs" && opsLogsRequestController) {
    opsLogsRequestSequence++;
    opsLogsRequestController.abort();
    opsLogsRequestController = null;
    const refreshButton = $("#ops-logs-refresh");
    if (refreshButton) {
      refreshButton.disabled = false;
      refreshButton.textContent = "重新整理";
      refreshButton.removeAttribute("aria-busy");
    }
    const refreshStatus = $("#ops-logs-refresh-status");
    if (refreshStatus) refreshStatus.textContent = "更新已取消";
  }
  trackPageVisit(tab);
  loadPanelForTab(tab);
}

function bindNavigation() {
  $("#nav-open").addEventListener("click", openNavigation);
  $("#nav-close").addEventListener("click", () => closeNavigation(true));

  $("#navigation-drawer").addEventListener("click", event => {
    const channel = event.target.closest(".channel-link");
    if (channel && !channel.hidden) switchTab(channel.dataset.tab);
  });
  $("#guide-toc")?.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#guide-section-"]');
    if (!link) return;
    const target = document.getElementById(decodeURIComponent(link.getAttribute("href").slice(1)));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#guide-toc-disclosure")?.removeAttribute("open");
    history.replaceState(null, "", "#" + target.id);
  });
  $("#navigation-drawer").addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const drawer = $("#navigation-drawer");
    const focusable = [...drawer.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(node => !node.hidden && node.getAttribute("aria-hidden") !== "true" && node.getClientRects().length);
    if (!focusable.length) {
      event.preventDefault();
      $("#nav-close").focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });

}

function trackPageVisit(tab) {
  const allowed = new Set(["workspace-home","staff","contributions","tasks","calendar","announcements","suggestions","polls","forum","guide","ops-logs","simulator","sessions","permissions","guild-analytics"]);
  if (!allowed.has(tab)) return;

  // 同一瀏覽器分頁在 30 分鐘內重複切換同一功能，不重複寫入訪問紀錄。
  // 使用 sessionStorage，不跨瀏覽器分頁，也不保存可識別個人的額外資料。
  const path = "/dashboard/" + tab;
  const visitKey = "ng-visit:" + path;
  const attemptedAt = Date.now();
  let previousAt = 0;
  try {
    previousAt = Number(sessionStorage.getItem(visitKey) || 0);
    if (Number.isFinite(previousAt) && attemptedAt - previousAt < 30 * 60 * 1000) return;
    sessionStorage.setItem(visitKey, String(attemptedAt));
  } catch {}

  fetch("/track/visit", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ path })
  }).then(response => {
    if (!response.ok) throw new Error("訪問紀錄未能保存");
  }).catch(() => {
    // 寫入失敗時還原冷卻狀態，讓下一次正常導航可以重試。
    try {
      if (sessionStorage.getItem(visitKey) === String(attemptedAt)) {
        if (previousAt) sessionStorage.setItem(visitKey, String(previousAt));
        else sessionStorage.removeItem(visitKey);
      }
    } catch {}
  });
}

function bindThemeToggle() {
  const root = document.documentElement;
  let saved = "dark";
  try {
    const preference = localStorage.getItem("ng-theme");
    if (preference === "light" || preference === "dark") saved = preference;
  } catch {}
  const applyTheme = theme => {
    if (!["light","dark"].includes(theme)) return;
    root.dataset.theme = theme;
    const picker = $("#user-menu-theme");
    if (picker) picker.value = theme;
    const publicPicker = $("#public-ui-theme");
    if (publicPicker) publicPicker.value = theme;
    try { localStorage.setItem("ng-theme", theme); } catch {}
  };
  applyTheme(saved);
  document.addEventListener("change",event=>{
    if(event.target?.id==="user-menu-theme" || event.target?.id==="public-ui-theme") applyTheme(event.target.value);
  });
}

async function loadPermissionSimulator() {
  try {
    simulatorData = await api("/api/permission-simulator");
    const roleSelect = $("#simulator-role");
    roleSelect.innerHTML = Object.entries(simulatorData.roles).map(([id, role]) =>
      `<option value="${escapeHtml(id)}">${escapeHtml(translateUiText(role.title))}</option>`
    ).join("");
    simulatedPermissions = new Set(simulatorData.grants
      .filter(row => row.role_id === roleSelect.value && Number(row.granted) === 1)
      .map(row => row.permission));
    roleSelect.addEventListener("change", () => {
      const selectedRole = roleSelect.value;
      simulatedPermissions = new Set(simulatorData.grants
        .filter(row => row.role_id === selectedRole && Number(row.granted) === 1)
        .map(row => row.permission));
      if (simulationActive) permissions = new Set(simulatedPermissions);
      renderSimulatorPermissions();
      if (simulationActive) { loadStaff(); loadContributions(); loadSuggestions(); window.loadPolls(); }
    });
    $("#simulator-start").addEventListener("click", () => {
      simulationActive = true;
      renderSimulatorPermissions();
      $("#simulation-banner").hidden = false;
      $("#simulator-start").hidden = true;
      $("#simulator-exit").hidden = false;
      switchTab("simulator");
    });
    $("#simulator-exit").addEventListener("click", () => {
      simulationActive = false;
      permissions = new Set(realPermissions);
      $("#simulation-banner").hidden = true;
      $("#simulator-start").hidden = false;
      $("#simulator-exit").hidden = true;
      renderSimulatorPermissions();
      switchTab("staff");
      loadStaff(); loadContributions(); loadSuggestions(); window.loadPolls();
    });
    renderSimulatorPermissions();
  } catch (error) {
    $("#simulator-content").textContent = error.message;
  }
}

function renderSimulatorPermissions() {
  if (!simulatorData) return;
  const roleId = $("#simulator-role").value;
  const granted = simulatedPermissions;
  const all = simulatorData.permissions;
  $("#simulator-content").innerHTML = all.map(permission => `
    <label class="permission-row"><span>${escapeHtml(permission)}</span>
      <input type="checkbox" data-sim-permission="${escapeHtml(permission)}" ${granted.has(permission) ? "checked" : ""}>
    </label>`).join("");
  $("#simulator-content").querySelectorAll("input[data-sim-permission]").forEach(input => {
    input.addEventListener("change", () => {
      if (!simulationActive) return;
      if (input.checked) granted.add(input.dataset.simPermission);
      else granted.delete(input.dataset.simPermission);
      permissions = new Set(granted);
      $("#simulation-banner").textContent = "模擬模式：目前顯示的權限僅供預覽，所有新增、修改、刪除、投票及審批操作均已封鎖；不會改動 Discord 或資料庫。";
      loadStaff(); loadContributions(); loadSuggestions(); window.loadPolls();
    });
  });
  if (simulationActive) permissions = new Set(granted);
}

async function boot() {
  $("#auth-retry").addEventListener("click", () => window.location.reload(), { once: true });
  $("#auth-refresh-retry").addEventListener("click", () => window.location.reload(), { once: true });
  bindThemeToggle();
  bindUiLocale();
  loadGuildAvatar();

  // 只記住本分頁曾成功驗證過 Session；不保存身份資料或權限。
  // 快速恢復只顯示空白工作區外殼，整個工作區保持 inert，直至伺服器重新核實。
  let previouslyVerified = false;
  try {
    previouslyVerified = sessionStorage.getItem("ng-session-ui-verified") === "1";
  } catch {}

  $("#dashboard").inert = true;
  $("#auth-loading").hidden = previouslyVerified;
  $("#welcome").hidden = true;
  $("#dashboard").hidden = !previouslyVerified;
  $("#auth-refresh-banner").hidden = !previouslyVerified;

  // 在等待 /api/me 前先呈現上次頁面；dashboard 仍維持 inert，
  // 因此這一步只改畫面，不載入資料、不授予權限或記錄瀏覽。
  if (previouslyVerified) applyTabView(getSavedDashboardTab());

  try {
    const me = await api("/api/me");
    currentStaff = me.staff;
    $("#public-settings").hidden = true;
    $("#nav-open").hidden = false;
    permissions = new Set(Array.isArray(me.permissions) ? me.permissions : []);
    realPermissions = new Set(permissions);
    if (typeof window.initTeamCalendar === "function") window.teamCalendar = window.initTeamCalendar({ api, can, translate: translateUiText, escapeHtml, getCurrentStaff: () => currentStaff });

    try { sessionStorage.setItem("ng-session-ui-verified", "1"); } catch {}
    $("#auth-loading").hidden = true;
    $("#auth-refresh-banner").hidden = true;
    $("#dashboard").hidden = false;
    $("#global-search-open").hidden = false;
    $("#dashboard").inert = false;
    const displayName = currentStaff.globalName || currentStaff.username;
    $("#user-slot").innerHTML = `
      <button id="user-menu-toggle" class="user-avatar-toggle" type="button" aria-label="開啟帳戶選單" aria-haspopup="true" aria-expanded="false">
        ${avatar(currentStaff)}
        <span class="user-avatar-caret" aria-hidden="true">⌄</span>
      </button>
      <div id="user-menu-panel" class="user-menu-panel" hidden>
        <section class="user-menu-section">
          <h3>帳號</h3>
          <div class="user-menu-identity">${avatar(currentStaff)}<span><b>${escapeHtml(displayName)}</b><small>${escapeHtml(currentStaff.roleTitle || "工作人員")}</small></span></div>
          <dl class="user-menu-account">
            <div><dt>帳號名稱</dt><dd class="user-menu-account-value" data-locale-protect>${escapeHtml(currentStaff.username || displayName)}</dd></div>
            <div><dt>Discord ID</dt><dd class="user-menu-account-value"><code>${escapeHtml(currentStaff.discordId || "—")}</code></dd></div>
            <div><dt>目前身分</dt><dd class="user-menu-account-value">${escapeHtml(currentStaff.roleTitle || "工作人員")}</dd></div>
          </dl>
        </section>
        <section class="user-menu-section">
          <h3>主題</h3>
          <label class="user-menu-setting"><span>顯示模式</span><select id="user-menu-theme"><option value="dark">深色</option><option value="light">淺色</option></select></label>
        </section>
        <section class="user-menu-section">
          <h3>語言</h3>
          <label class="user-menu-setting"><span>介面語言</span><select id="user-menu-language"><option value="zh-Hant">繁體中文</option><option value="zh-Hans">簡體中文</option><option value="en">English</option></select></label>
        </section>
        <button id="user-menu-logout" class="user-menu-logout" type="button">登出</button>
        <p id="user-menu-status" class="muted tiny" role="status" aria-live="polite"></p>
      </div>`;
    const themePicker = $("#user-menu-theme");
    if (themePicker) themePicker.value = document.documentElement.dataset.theme || "dark";
    const languagePicker = $("#user-menu-language");
    if (languagePicker) languagePicker.value = activeLocale;
    $("#welcome-name").textContent = displayName;
    $("#role-pill").textContent = currentStaff.roleTitle || "工作人員";

    // 導覽入口與分頁切換共用同一套伺服器核實權限，避免只隱藏部分入口。
    document.querySelectorAll(".channel-link[data-tab]").forEach(button => {
      button.hidden = !canViewDashboardTab(button.dataset.tab);
    });
    document.querySelectorAll(".channel-navigation .nav-category").forEach(category => {
      if (category.id === "operations-category") return;
      category.hidden = !category.querySelector(".channel-link:not([hidden])");
    });
    // 導覽及操作控制只在本次伺服器驗證成功後啟用。
    if (can("permissions.manage")) $("#operations-category").hidden = false;
    $("#guild-analytics-tab").hidden = !can("guild.analytics.view");
    $("#forum-tab").hidden = !can("forum.view");
    $("#forum-compose").hidden = !can("forum.create");
    bindNavigation();
    bindEvents();
    await window.bindPollEvents();

    // 恢復上次所在頁面；管理頁仍須以本次伺服器權限重新核實。
    switchTab(getSavedDashboardTab());

    $("#suggestion-form").hidden = !can("suggestions.create");
    $("#poll-form").hidden = !can("polls.create");
  } catch (error) {
    $("#dashboard").inert = true;

    if (error.status === 401 || error.message === "請先登入") {
      try { sessionStorage.removeItem("ng-session-ui-verified"); } catch {}
      $("#dashboard").hidden = true;
      $("#auth-refresh-banner").hidden = true;
      $("#auth-loading").hidden = true;
      $("#welcome").hidden = false;
      $("#public-settings").hidden = false;
      $("#nav-open").hidden = true;
      const publicTheme = $("#public-ui-theme");
      if (publicTheme) publicTheme.value = document.documentElement.dataset.theme || "dark";
      const publicLanguage = $("#public-ui-language");
      if (publicLanguage) publicLanguage.value = activeLocale;
      return;
    }

    // 曾成功登入的分頁遇到短暫網絡故障時，保留工作區外殼但不允許操作。
    if (previouslyVerified) {
      $("#dashboard").hidden = false;
      $("#auth-loading").hidden = true;
      $("#auth-refresh-banner").hidden = false;
      $("#auth-refresh-message").textContent =
        "暫時無法確認登入狀態；工作區已暫停操作，這不代表你已登出。請重試。";
      $("#auth-refresh-retry").hidden = false;
      return;
    }

    $("#dashboard").hidden = true;
    $("#welcome").hidden = true;
    $("#auth-loading").hidden = false;
    $("#auth-loading").querySelector("h1").textContent = "暫時無法確認登入狀態";
    $("#auth-loading").querySelector("p").textContent =
      "連線或驗證服務暫時未能完成回應。這不代表你已登出，請稍後重試。";
    $("#auth-error").textContent = error.message || "連線失敗";
    $("#auth-retry").hidden = false;
  }
}
function populateStaffRoleFilter() {
  const container = $("#staff-role-filter");
  if (!container) return;
  const selected = new Set(Array.from(container.querySelectorAll('input[data-role-filter]:checked')).map(input => input.value));
  container.innerHTML = staffRoleOptions.map(role =>
    '<label class="staff-role-chip"><input type="checkbox" data-role-filter value="' + escapeHtml(role.id) + '" ' + (selected.has(role.id) ? "checked" : "") + '><span>' + escapeHtml(translateUiText(role.title)) + '</span></label>'
  ).join("");
}

function renderStaffRoster() {
  const sortField = $("#staff-sort-field")?.value || "rank";
  const sortDirection = $("#staff-sort-direction")?.value || "desc";
  const roleFilter = $("#staff-role-filter");
  const selectedRoles = roleFilter ? Array.from(roleFilter.querySelectorAll('input[data-role-filter]:checked')).map(input => input.value) : [];
  const filtered = staffCache.filter(staff =>
    !selectedRoles.length || selectedRoles.some(id => (staff.roleIds || []).includes(id))
  );
  filtered.sort((a, b) => {
    const av = Number(sortField === "contribution" ? a.contributionTotal : a.rank) || 0;
    const bv = Number(sortField === "contribution" ? b.contributionTotal : b.rank) || 0;
    const diff = sortDirection === "asc" ? av - bv : bv - av;
    return diff || String(a.globalName || a.username || "").localeCompare(String(b.globalName || b.username || ""), "zh-Hant");
  });
  $("#staff-count").textContent = selectedRoles.length ? filtered.length + " / " + staffCache.length + " 人" : filtered.length + " 人";
  $("#staff-list").innerHTML = filtered.length ? filtered.map(staff =>
    '<div class="staff-card">' +
      avatar(staff) +
      '<div class="staff-main">' +
        '<div class="staff-name-line"><b>' + escapeHtml(staff.globalName || staff.username) + '</b>' + roleBadgeMarkup(staff.roleIds, staff.roleTitle) + '</div>' +
        (staff.discordId ? '<small class="staff-discord-id">' + escapeHtml(staff.discordId) + '</small>' : '') +
        (staff.presenceStatus === null && staff.discordId !== currentStaff.discordId ? "" :
          '<small class="presence">' + escapeHtml(translateUiText((staff.discordId === currentStaff.discordId ? currentStaff.presenceStatus : staff.presenceStatus) === "online" ? "在線" : "離線")) + '</small>') +
        (can("permissions.manage") ? '<button class="presence-toggle-button ' + (staff.presenceHidden ? "is-hidden" : "is-visible") + '" type="button" data-presence-staff="' + escapeHtml(staff.discordId) + '" aria-pressed="' + (staff.presenceHidden ? "true" : "false") + '">' + translateUiText(staff.presenceHidden ? "隱身已開啟" : "隱身已關閉") + '</button>' : '') +
      '</div>' +
      '<span class="rank">' + escapeHtml(translateUiText('貢獻 ' + (Number(staff.contributionTotal) || 0) + ' 分')) + '</span>' +
    '</div>'
  ).join("") : '<div class="empty">沒有符合條件的工作人員</div>';
}

async function loadStaff() {
  const data = await api("/api/staff");
  staffCache = data.staff || [];
  staffRoleOptions = data.roles || [];
  populateStaffRoleFilter();
  renderStaffRoster();
  const syncText = data.sync?.last_sync_at
    ? formatLogTime(Number(data.sync.last_sync_at))
    : "尚未完成同步";
  const syncState = data.sync || {};
  const leaseActive = Number(syncState.lease_expires_at || 0) > Math.floor(Date.now() / 1000);
  const syncStatus = syncState.status === "running" ? (leaseActive ? "同步處理中" : "等待下一頁同步") : "閒置";
  const syncError = syncState.last_error ? ` · 上次錯誤：${String(syncState.last_error).slice(0, 160)}` : "";
  $("#staff-sync-info").textContent = translateUiText(`名冊同步：${syncText} · ${syncStatus}${syncError}`);
  $("#staff-sync-button").hidden = !can("permissions.manage");



  $("#contribution-form").hidden = !can("contributions.create");
  if (can("contributions.create")) {
    $("#contrib-person").innerHTML = staffCache.map(staff => `
      <option value="${escapeHtml(staff.discordId)}">
        ${escapeHtml(staff.globalName || staff.username)} · ${escapeHtml(staff.roleTitle)}
      </option>
    `).join("");
  }
}

const recordCacheTtlMs = 6 * 60 * 60 * 1000;
let recordCacheDbPromise = null;
let recordCacheWriteCount = 0;
const recordLoadStates = Object.create(null);
const recordSearchTimers = Object.create(null);
const restoredSearchScopes = new Set();

function recordSearchStateKey(scope) {
  const identity = currentStaff?.discordId || "unknown";
  const grants = [...permissions].sort().join(",");
  return "ng-record-search:" + identity + ":" + grants + ":" + scope;
}

function restoreRecordSearchStateOnce(scope, searchId, statusId, categoryId = null) {
  if (restoredSearchScopes.has(scope)) return null;
  restoredSearchScopes.add(scope);
  try {
    const saved = JSON.parse(sessionStorage.getItem(recordSearchStateKey(scope)) || "null");
    if (!saved) return null;
    const search = document.getElementById(searchId);
    const status = document.getElementById(statusId);
    const category = categoryId ? document.getElementById(categoryId) : null;
    if (search && typeof saved.q === "string") search.value = saved.q;
    if (status && typeof saved.status === "string" && [...status.options].some(option => option.value === saved.status)) {
      status.value = saved.status;
    }
    if (category && typeof saved.category === "string" && [...category.options].some(option => option.value === saved.category)) {
      category.value = saved.category;
    }
    return Number.isInteger(saved.page) && saved.page > 0 ? saved.page : 1;
  } catch { return null; }
}

function saveRecordSearchState(scope, searchId, statusId, page, categoryId = null) {
  try {
    sessionStorage.setItem(recordSearchStateKey(scope), JSON.stringify({
      q: document.getElementById(searchId)?.value.trim() || "",
      status: document.getElementById(statusId)?.value || "all",
      category: categoryId ? (document.getElementById(categoryId)?.value || "all") : undefined,
      page: Number.isInteger(page) && page > 0 ? page : 1
    }));
  } catch {}
}

function recordPanelCacheKey(scope, params) {
  const identity = currentStaff?.discordId || "unknown";
  const grants = [...permissions].sort().join(",");
  return "ng-record-panel:" + identity + ":" + grants + ":" + scope + ":" + params.toString();
}

function openRecordCacheDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (recordCacheDbPromise) return recordCacheDbPromise;
  recordCacheDbPromise = new Promise(resolve => {
    try {
      const request = window.indexedDB.open("nightgod-staff-record-cache", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("snapshots")) db.createObjectStore("snapshots", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return recordCacheDbPromise;
}

function isRecordCacheFresh(value) {
  const savedAt = Number(value?.savedAt);
  const age = Date.now() - savedAt;
  return value?.version === 2 && Number.isFinite(savedAt) && age >= 0 && age <= recordCacheTtlMs;
}

async function readRecordCache(key) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || "null");
    if (isRecordCacheFresh(value)) return value;
    if (value) sessionStorage.removeItem(key);
  } catch {}
  const db = await openRecordCacheDb();
  if (db) {
    try {
      const value = await new Promise(resolve => {
        const request = db.transaction("snapshots", "readonly").objectStore("snapshots").get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      });
      if (isRecordCacheFresh(value)) return value;
      if (value?.key) {
        const cleanup = db.transaction("snapshots", "readwrite");
        cleanup.objectStore("snapshots").delete(key);
      }
    } catch {}
  }
  return null;
}

async function writeRecordCache(snapshot) {
  let serialized = "";
  try { serialized = JSON.stringify(snapshot); } catch {}
  if (serialized && serialized.length <= 256000) {
    try { sessionStorage.setItem(snapshot.key, serialized); } catch {}
  }
  const db = await openRecordCacheDb();
  if (db) {
    try {
      await new Promise(resolve => {
        const tx = db.transaction("snapshots", "readwrite");
        tx.objectStore("snapshots").put(snapshot);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
        tx.onabort = resolve;
      });
      // 不要每次儲存列表都掃描整個快取庫；每 25 次寫入才清理過期項目。
      recordCacheWriteCount += 1;
      if (recordCacheWriteCount % 25 === 0) {
        const cleanup = db.transaction("snapshots", "readwrite");
        const cursor = cleanup.objectStore("snapshots").openCursor();
        cursor.onsuccess = () => {
          const item = cursor.result;
          if (!item) return;
          if (!item.value.savedAt || Date.now() - item.value.savedAt > recordCacheTtlMs) item.delete();
          item.continue();
        };
      }
    } catch {}
  }
}

function beginRecordLoad(scope) {
  const previous = recordLoadStates[scope];
  if (previous) previous.controller.abort();
  const state = { sequence: (previous?.sequence || 0) + 1, controller: new AbortController() };
  recordLoadStates[scope] = state;
  return state.sequence;
}

function isCurrentRecordLoad(scope, sequence) {
  return recordLoadStates[scope]?.sequence === sequence;
}

async function fetchRecordPanel(scope, params, ids, path) {
  const sequence = beginRecordLoad(scope);
  const key = recordPanelCacheKey(scope, params);
  const signal = recordLoadStates[scope].controller.signal;
  // 先啟動網絡請求，再讀取 IndexedDB 快取；避免磁碟快取讀取拖慢 API 起步。
  const cachePromise = readRecordCache(key);
  const requestPromise = api(path, { signal });
  // 快取與網絡同時啟動；若網絡先完成，不再等待慢速 IndexedDB 開啟。
  // 若快取先完成，先顯示舊畫面作為即時預覽，隨後以伺服器結果覆蓋。
  let data;
  try {
    const first = await Promise.race([
      cachePromise.then(snapshot => ({ type: "cache", snapshot })),
      requestPromise.then(data => ({ type: "network", data }))
    ]);
    if (!isCurrentRecordLoad(scope, sequence)) return null;
    if (first.type === "cache" && first.snapshot) {
      restoreRecordPanelSnapshot(first.snapshot, ids, scope, sequence);
      data = await requestPromise;
    } else if (first.type === "network") {
      data = first.data;
    } else {
      data = await requestPromise;
    }
  } catch (error) {
    if (!isCurrentRecordLoad(scope, sequence)) return null;
    if (error?.name === "AbortError") return null;
    const list = document.getElementById(ids[0]);
    if (list?.dataset.cacheState === "stale") {
      delete list.dataset.cacheState;
      list.dataset.cacheState = "offline";
      refreshRecordCacheLabels();
      list.inert = false;
      list.setAttribute("aria-busy", "false");
    }
    throw error;
  }
  if (!isCurrentRecordLoad(scope, sequence)) return null;
  return { data, key, ids, scope, sequence };
}

function restoreRecordPanelSnapshot(snapshot, ids, scope, sequence) {
  if (!snapshot || (scope && !isCurrentRecordLoad(scope, sequence))) return false;
  try {
    for (const id of ids) {
      const node = document.getElementById(id);
      const saved = snapshot.nodes?.[id];
      if (!node || !saved) continue;
      if (saved.html !== undefined) node.innerHTML = saved.html;
      if (saved.text !== undefined) node.textContent = saved.text;
      if (saved.disabled !== undefined) node.disabled = saved.disabled;
      if (saved.renderSignature !== undefined) node.dataset.renderSignature = saved.renderSignature;
      else if (saved.html !== undefined) delete node.dataset.renderSignature;
    }
    const list = document.getElementById(ids[0]);
    if (list) {
      list.dataset.cacheState = "stale";
      refreshRecordCacheLabels();
      list.inert = true;
      list.setAttribute("aria-busy", "true");
    }
    return true;
  } catch { return false; }
}

async function saveRecordPanelCache(context) {
  if (!context || !isCurrentRecordLoad(context.scope, context.sequence)) return;
  const nodes = {};
  for (const id of context.ids) {
    const node = document.getElementById(id);
    if (!node) continue;
    nodes[id] = {
      ...(id.endsWith("-list") ? { html: node.innerHTML } : {}),
      ...(!id.endsWith("-list") ? { text: node.textContent } : {}),
      ...("disabled" in node ? { disabled: node.disabled } : {}),
      ...(node.dataset.renderSignature ? { renderSignature: node.dataset.renderSignature } : {})
    };
  }
  void writeRecordCache({ key: context.key, version: 2, savedAt: Date.now(), nodes });
  if (!isCurrentRecordLoad(context.scope, context.sequence)) return;
  const list = document.getElementById(context.ids[0]);
  if (list) {
    delete list.dataset.cacheState;
    delete list.dataset.cacheLabel;
    list.inert = false;
    list.setAttribute("aria-busy", "false");
  }
}

function scheduleRecordSearch(scope, callback, delay = 350) {
  clearTimeout(recordSearchTimers[scope]);
  recordSearchTimers[scope] = setTimeout(() => {
    delete recordSearchTimers[scope];
    callback();
  }, delay);
}

window.translateUiText = translateUiText;
window.fetchRecordPanel = fetchRecordPanel;
window.saveRecordPanelCache = saveRecordPanelCache;
window.scheduleRecordSearch = scheduleRecordSearch;
window.restoreRecordSearchStateOnce = restoreRecordSearchStateOnce;
window.saveRecordSearchState = saveRecordSearchState;

async function loadContributions(page = contributionPage) {
  const restoredPage = restoreRecordSearchStateOnce("contributions", "contribution-search", "contribution-status", "contribution-category-filter");
  if (restoredPage !== null && page === 1 && contributionPage === 1) page = restoredPage;
  const params = new URLSearchParams({
    page: String(page),
    q: $("#contribution-search")?.value.trim() || "",
    status: $("#contribution-status")?.value || "all",
    category: $("#contribution-category-filter")?.value || "all"
  });
  const cacheIds = ["contribution-list","contribution-count","contribution-page-info","contribution-prev","contribution-next"];
  const panel = await fetchRecordPanel("contributions", params, cacheIds, "/api/contributions?" + params.toString());
  if (!panel) return;
  const data = panel.data;
  if (Array.isArray(data.roles)) staffRoleOptions = data.roles;
  const records = data.contributions || [];
  contributionPage = data.pagination?.page || 1;
  saveRecordSearchState("contributions", "contribution-search", "contribution-status", contributionPage, "contribution-category-filter");
  contributionRecords = records;
  const pagination = data.pagination || { page: 1, totalPages: 1, total: records.length };
  $("#contribution-count").textContent = `${pagination.total} 項`;
  $("#contribution-page-info").textContent = `第 ${pagination.page} / ${pagination.totalPages} 頁 · 共 ${pagination.total} 項`;
  $("#contribution-prev").disabled = pagination.page <= 1;
  $("#contribution-next").disabled = pagination.page >= pagination.totalPages;

  const contributionList = $("#contribution-list");
  const contributionRenderSignature = JSON.stringify(records);
  if (contributionList.dataset.renderSignature !== contributionRenderSignature) {
  $("#contribution-list").innerHTML = records.length
    ? records.map(record => {
        const returned = record.status === "returned";
        const actions = [
          `<button class="button secondary" data-contrib-action="details" data-id="${record.id}">查看審核及修改歷史</button>`,
          can("contributions.edit") && !returned ? `<button class="button secondary" data-contrib-action="edit" data-id="${record.id}">修改</button>` : "",
          can("contributions.review") && !returned && !record.reviewed_by_me ? `<button class="button action-agree" data-contrib-action="agree" data-id="${record.id}">同意</button><button class="button action-object" data-contrib-action="object" data-id="${record.id}">提出異議</button>` : "",
          can("contributions.return") && !returned ? `<button class="button action-return" data-contrib-action="return" data-id="${record.id}">回退</button>` : "",
          can("contributions.delete") ? `<button class="button danger" data-contrib-action="delete" data-id="${record.id}">永久刪除</button>` : ""
        ].join("");
        return `
          <article class="record contribution-card">
            <div class="contribution-record-top">
              <div class="contribution-record-id">
                <span>編號 #${record.id}</span>
                ${returned ? '<span class="contribution-status-returned">已回退</span>' : ""}
              </div>
              <div class="contribution-record-points ${Number(record.points) > 0 ? "is-positive" : Number(record.points) < 0 ? "is-negative" : "is-invalid"}">${Number(record.points) > 0 ? "+" : ""}${Number(record.points)} 分${Number(record.points) === 0 ? "（無效）" : ""}</div>
            </div>
            <div class="contribution-record-person-box">
              <b class="contribution-record-person">${escapeHtml(record.nickname || record.global_name || record.username || record.staff_discord_id)}</b>
              <small class="contribution-record-discord-id">${escapeHtml(record.staff_discord_id || "")}</small>
            </div>
            <div class="contribution-record-title">類別：<span class="contribution-category-value" data-locale-protect>${escapeHtml(record.category || "沒有")}</span></div>
            <p class="contribution-description" data-locale-protect>${escapeHtml(record.description)}</p>
            <small>建立：${formatLogTime(record.created_at)}</small>
            ${returned ? `<div class="contribution-return-details"><p class="return-reason">回退原因：<span class="return-reason-value" data-locale-protect>${escapeHtml(record.return_reason || "未提供")}</span></p><small>回退者：<span data-locale-protect>${escapeHtml(record.returner_nickname || record.returner_global_name || record.returner_username || record.returned_by || "未知")}</span>${roleBadgeMarkup(record.returnerRoleIds, record.returner_role_title)} · ${formatLogTime(record.returned_at)}</small></div>` : ""}
            <div class="contribution-history" id="contribution-detail-${record.id}" hidden></div>
            ${actions ? `<div class="suggestion-actions">${actions}</div>` : ""}
          </article>`;
      }).join("")
    : '<div class="empty">尚未有貢獻紀錄</div>';
  contributionList.dataset.renderSignature = contributionRenderSignature;
  }
  await saveRecordPanelCache(panel);
}

const suggestionStatus = {
  pending: "等待審批",
  approved: "已批准",
  rejected: "已拒絕",
  revision_requested: "要求修改"
};

let suggestionPage = 1;

async function loadSuggestions(page = suggestionPage) {
  const restoredPage = restoreRecordSearchStateOnce("suggestions", "suggestion-search", "suggestion-status");
  if (restoredPage !== null && page === 1 && suggestionPage === 1) page = restoredPage;
  const params = new URLSearchParams({
    page: String(page),
    q: $("#suggestion-search")?.value.trim() || "",
    status: $("#suggestion-status")?.value || "all"
  });
  const cacheIds = ["suggestion-list","suggestion-count","suggestion-page-info","suggestion-prev","suggestion-next"];
  const panel = await fetchRecordPanel("suggestions", params, cacheIds, "/api/suggestions?" + params.toString());
  if (!panel) return;
  const data = panel.data;
  const suggestions = data.suggestions || [];
  suggestionPage = data.pagination?.page || 1;
  saveRecordSearchState("suggestions", "suggestion-search", "suggestion-status", suggestionPage);
  const pagination = data.pagination || { page: 1, totalPages: 1, total: suggestions.length };
  $("#suggestion-count").textContent = `${pagination.total} 項`;
  $("#suggestion-page-info").textContent = `第 ${pagination.page} / ${pagination.totalPages} 頁 · 共 ${pagination.total} 項`;
  $("#suggestion-prev").disabled = pagination.page <= 1;
  $("#suggestion-next").disabled = pagination.page >= pagination.totalPages;

  const suggestionList = $("#suggestion-list");
  const suggestionRenderSignature = JSON.stringify(suggestions);
  if (suggestionList.dataset.renderSignature !== suggestionRenderSignature) {
  $("#suggestion-list").innerHTML = suggestions.length
    ? suggestions.map(item => {
        const isOwner = item.submitted_by === currentStaff.discordId;
        const canReview = can("suggestions.review") &&
          item.submitted_by !== currentStaff.discordId &&
          ["pending", "revision_requested"].includes(item.status);

        const canRevise = can("suggestions.create") && isOwner && item.status === "revision_requested";

        return `
          <article class="record suggestion-card" data-suggestion-id="${item.id}">
            <div class="record-top">
              <b>#${item.id} · <span class="suggestion-title-value" data-locale-protect>${escapeHtml(item.title)}</span></b>
              <span class="status status-${escapeHtml(item.status)}">
                ${escapeHtml(suggestionStatus[item.status] || item.status)}
              </span>
            </div>
            <p class="suggestion-description-value" data-locale-protect>${escapeHtml(item.description)}</p>
            <small>提交者：<span class="suggestion-submitter-value" data-locale-protect>${escapeHtml(item.submitter_nickname || item.submitter_global_name || item.submitter_username || item.submitted_by)}</span> · ${formatLogTime(item.created_at)}</small>

            <div class="suggestion-actions">
              <button class="button secondary" data-action="details" data-id="${item.id}">查看審批歷史</button>
              ${can("suggestions.delete") ? `<button class="button danger" data-action="delete" data-id="${item.id}">刪除建議</button>` : ""}
            </div>

            <div class="suggestion-detail" id="suggestion-detail-${item.id}" hidden></div>

            ${canReview ? `
              <div class="review-box">
                <label>審批決定
                  <select id="decision-${item.id}">
                    <option value="approved">批准</option>
                    <option value="rejected">拒絕</option>
                    <option value="revision_requested">要求修改</option>
                  </select>
                </label>
                <label>審批意見
                  <textarea id="comment-${item.id}" rows="2" maxlength="2000" placeholder="填寫審批意見"></textarea>
                </label>
                <button class="button primary" data-action="review" data-id="${item.id}">提交審批</button>
              </div>
            ` : ""}

            ${canRevise ? `
              <div class="review-box">
                <h3>修改並重新提交</h3>
                <label>新標題
                  <input id="revise-title-${item.id}" maxlength="120" value="${escapeHtml(item.title)}">
                </label>
                <label>修改內容
                  <textarea id="revise-description-${item.id}" rows="3" maxlength="3000">${escapeHtml(item.description)}</textarea>
                </label>
                <button class="button primary" data-action="revise" data-id="${item.id}">重新提交</button>
              </div>
            ` : ""}
          </article>
        `;
      }).join("")
    : '<div class="empty">目前沒有建議紀錄</div>';
  suggestionList.dataset.renderSignature = suggestionRenderSignature;
  }
  await saveRecordPanelCache(panel);
}

async function showSuggestionDetails(id) {
  const target = $(`#suggestion-detail-${id}`);
  if (!target) return;

  if (!target.hidden) {
    target.hidden = true;
    return;
  }

  target.hidden = false;
  target.innerHTML = '<p class="muted tiny">載入審批歷史中…</p>';

  try {
    const data = await api(`/api/suggestions/${id}`);
    const reviews = data.reviews || [];

    target.innerHTML = reviews.length
      ? reviews.map(review => `
        <div class="review-entry">
          <b>${escapeHtml({
            approved: "批准",
            rejected: "拒絕",
            revision_requested: "要求修改"
          }[review.decision] || review.decision)}</b>
          <p class="review-free-text">${review.comment ? '<span data-locale-protect>'+escapeHtml(review.comment)+'</span>' : "沒有留下文字意見"}</p>
          <small>審核者：${escapeHtml(review.reviewer_nickname || review.reviewer_global_name || review.reviewer_username || review.reviewer_discord_id)} · ${formatLogTime(review.created_at)}</small>
        </div>
      `).join("")
      : '<p class="muted tiny">尚未有審批紀錄</p>';
  } catch (error) {
    target.textContent = error.message;
  }
}

const LOG_EVENT_NAMES = {
  login_success:"成功登入",login_callback:"登入驗證回調（舊紀錄）",login_denied:"登入遭拒",login_requested:"發起登入",logout:"使用者登出",
  server_error:"伺服器錯誤",request_rejected:"無效或不存在的請求",operation:"後台操作",api_read:"讀取資料",access_denied:"未獲授權的存取嘗試",rate_limited:"操作頻率超出限制",
  staff_sync_page:"同步 Discord 工作人員名冊",staff_presence_visibility_changed:"修改工作人員在線狀態顯示",
  contribution_created:"新增貢獻紀錄",contribution_edited:"修改貢獻紀錄",contribution_deleted:"刪除貢獻紀錄",contribution_returned:"回退貢獻紀錄",contribution_reviewed:"審核貢獻紀錄",
  poll_created:"建立投票",poll_deleted:"刪除投票",poll_voted:"提交投票",poll_status_changed:"更改投票狀態",
  suggestion_created:"提交建議",suggestion_deleted:"刪除建議",suggestion_revised:"修改建議內容",suggestion_reviewed:"審核建議"
};
const LOG_KEY_NAMES={username:"Discord 使用者名稱",hidden:"是否隱藏在線狀態",pollId:"投票編號",optionId:"所選選項編號",oldStatus:"原本狀態",newStatus:"更新後狀態",title:"標題",decision:"審核結果",comment:"審核意見",reason:"原因",status:"目前狀態",staffDiscordId:"工作人員 Discord ID",category:"貢獻類別",description:"工作內容",points:"分數",suggestionId:"建議編號",contributionId:"貢獻紀錄編號",oldValue:"修改前",newValue:"修改後",id:"紀錄編號",targetDiscordId:"目標 Discord ID",source:"來源",error:"錯誤訊息",revoked:"撤銷數量"};
const LOG_VALUE_NAMES={true:"是",false:"否",approved:"已批准",rejected:"已拒絕",revision_requested:"要求修改",pending:"待處理",draft:"草稿",open:"進行中",closed:"已結束",cancelled:"已取消",http_request:"網站請求",GET:"讀取資料",POST:"新增／提交",PATCH:"修改資料",PUT:"更新資料",DELETE:"刪除資料"};
function formatLogTime(value){ return window.formatUtc8DateTime(value); }
function humanLogValue(value){if(typeof value==="boolean")return value?"是":"否";if(value===null||value===undefined||value==="")return "—";if(typeof value==="string")return LOG_VALUE_NAMES[value]||value;if(typeof value==="object")return JSON.stringify(value,null,2);return String(value);}
function humanLogDetails(value){
  if(!value)return "";
  try{const parsed=JSON.parse(value);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return humanLogValue(parsed);return Object.entries(parsed).map(([key,item])=>(LOG_KEY_NAMES[key]||key)+"："+humanLogValue(item)).join("\n");}
  catch{return String(value);}
}
function humanLogRoute(route){
  const known={"/api/staff":"工作人員名冊","/api/staff/sync":"同步 Discord 名冊","/api/contributions":"貢獻紀錄","/api/suggestions":"建議中心","/api/polls":"投票中心","/api/ops/logs":"後台日誌","/api/permission-simulator":"權限模擬器"};
  if(known[route])return known[route];
  if(/^\/api\/contributions\/\d+\/review$/.test(route))return "審核貢獻紀錄";
  if(/^\/api\/contributions\/\d+\/return$/.test(route))return "回退貢獻紀錄";
  if(/^\/api\/contributions\/\d+$/.test(route))return "修改或刪除貢獻紀錄";
  if(/^\/api\/suggestions\/\d+\/review$/.test(route))return "審核建議";
  if(/^\/api\/suggestions\/\d+$/.test(route))return "查看或刪除建議";
  if(/^\/api\/polls\/\d+/.test(route))return "管理投票";
  if(/^\/api\/staff\/\d+\/presence$/.test(route))return "修改工作人員在線顯示";
  if(route==="/auth/login")return "Discord 登入入口";if(route==="/auth/callback")return "Discord 登入驗證";if(route==="/auth/logout")return "登出";return "其他網站功能";
}
function logField(label,value,code=false){return '<div class="log-embed-field"><span>'+escapeHtml(label)+'</span><strong'+(code?' class="log-embed-code"':'')+'>'+escapeHtml(value||"—")+'</strong></div>';}
function logIdentityFields(label,item,prefix="actor"){
  const username=item[prefix+"_username"]||item[prefix+"_global_name"]||item[prefix+"_nickname"]||"",id=item[prefix+"_discord_id"]||"";
  return logField(label+" · Discord 使用者名稱",username||(id?"名稱未同步":"未登入訪客"))+
    (item[prefix+"_global_name"]&&item[prefix+"_global_name"]!==username?logField(label+" · 顯示名稱",item[prefix+"_global_name"]):"")+
    logField(label+" · Discord ID",id||"無",true);
}
function logEmbed(title,tag,fields,timestamp,details=""){
  return '<article class="log-embed"><div class="log-embed-accent"></div><div class="log-embed-body"><div class="log-embed-heading"><b>'+escapeHtml(title)+'</b><span class="log-embed-tag">'+escapeHtml(tag)+'</span></div><div class="log-embed-fields">'+fields+'</div>'+
    (details?'<details class="log-embed-details"><summary>查看詳細內容</summary><pre>'+escapeHtml(humanLogDetails(details))+'</pre></details>':'')+
    '<div class="log-embed-footer">'+escapeHtml(formatLogTime(timestamp))+'</div></div></article>';
}
function renderVisitorRecord(item,signedIn=false){
  const fields=logField("Discord 使用者名稱",item.discord_username||"未關聯")+
    logField("顯示名稱",item.display_name||"未關聯")+
    logField("Discord ID",item.discord_id||"無",true)+
    logField("首次到訪",formatLogTime(item.first_seen_at))+
    logField("最近到訪",formatLogTime(item.last_seen_at))+
    logField("瀏覽頁面",item.paths||"—")+
    logField("已關聯 Discord 帳戶",signedIn?(item.linked_discord_ids||item.discord_id||"是"):"否")+
    logField("瀏覽器資訊",item.user_agent||"未提供")+
    logField("訪客識別碼（遮蔽）",item.visitor_key_hint?"…"+String(item.visitor_key_hint):"—",true)+
    logField("到訪次數",String(item.visit_count||0));
  return logEmbed(signedIn?"登入用戶訪問摘要":"未登入訪客摘要",signedIn?"登入用戶":"訪客",fields,item.last_seen_at);
}
function updateOpsLogFilterCount(){
  const count=Object.values(opsLogsFilters).filter(value=>String(value||"").trim()).length;
  const node=$("#ops-log-filter-count");
  if(node)node.textContent=count?count+" 項條件":"未套用";
}
function renderOpsMonitoring(monitoring){
  const alerts=Array.isArray(monitoring?.alerts)?monitoring.alerts:[];
  const names={login_denied:"登入遭拒",access_denied:"未獲授權",rate_limited:"觸發速率限制",server_error:"伺服器錯誤",request_rejected:"無效／不存在請求"};
  const routeNames={"/auth/login":"Discord 登入入口","/auth/callback":"Discord 登入驗證","/api/ops/logs/export":"日誌 CSV 匯出"};
  const alertsNode=$("#ops-log-alerts");
  if(alertsNode) alertsNode.innerHTML=alerts.length?alerts.map(item=>{
    const severity=item.severity==="high"?"高":item.severity==="medium"?"中":"留意";
    return '<article class="ops-alert ops-alert-'+escapeHtml(item.severity||"low")+'"><div><b>'+escapeHtml(names[item.eventType]||item.eventType)+'</b><span class="ops-alert-level">'+severity+'級訊號</span></div><strong>'+Number(item.eventCount||0)+' 次</strong><p>'+escapeHtml(routeNames[item.route]||humanLogRoute(item.route||""))+'</p><small>首次：'+escapeHtml(formatLogTime(item.firstSeenAt))+' · 最近：'+escapeHtml(formatLogTime(item.lastSeenAt))+'</small></article>';
  }).join(""):'<p class="empty">最近 15 分鐘未有達到提示門檻的異常事件。這不代表沒有風險，只代表目前未觸發這些規則。</p>';
  const counts=monitoring?.last24h||{};
  const metricNames={login_success:"成功登入",login_denied:"登入遭拒",access_denied:"未獲授權",rate_limited:"速率限制",server_error:"伺服器錯誤",request_rejected:"無效請求",api_read:"資料讀取",operation:"寫入操作",logout:"登出"};
  const metricsNode=$("#ops-log-health");
  if(metricsNode){
    const items=Object.entries(metricNames).map(([key,label])=>({key,label,count:Number(counts[key]||0)}));
    metricsNode.innerHTML=items.map(item=>'<div class="ops-log-metric"><span>'+escapeHtml(item.label)+'</span><b>'+item.count.toLocaleString("en-US")+'</b></div>').join("");
  }
  renderOpsPerformance();
}
async function loadOpsMonitoring(force = false) {
  if (!can("permissions.manage")) return;
  if (!force && opsMonitoringCache && Date.now() - opsMonitoringCacheAt <= 30000) {
    renderOpsMonitoring(opsMonitoringCache);
    return;
  }
  if (opsMonitoringRequest) {
    const pending = await opsMonitoringRequest;
    renderOpsMonitoring(pending.monitoring);
    return;
  }
  const request = api("/api/ops/logs/monitoring").then(data => {
    opsMonitoringCache = data.monitoring || {};
    opsMonitoringCacheAt = Date.now();
    renderOpsMonitoring(opsMonitoringCache);
    return data;
  }).finally(() => {
    if (opsMonitoringRequest === request) opsMonitoringRequest = null;
  });
  opsMonitoringRequest = request;
  await request;
}
function renderLogPager(data,key){
  const total=Number(data.totals?.[key]||0),pages=Math.ceil(total/(data.limit||50));
  const node=document.querySelector('[data-log-page="'+key+'"]'),prev=document.querySelector('[data-log-prev="'+key+'"]'),next=document.querySelector('[data-log-next="'+key+'"]');
  if(node)node.textContent="第 "+(total?opsLogsPages[key]:0)+" / "+pages+" 頁 · 共 "+total+" 筆";
  if(prev)prev.disabled=opsLogsPages[key]<=1;if(next)next.disabled=opsLogsPages[key]>=pages;
}
let guildAnalyticsData = null;
let guildAnalyticsLoadedAt = 0;
let guildAnalyticsRequest = null;
function formatAnalyticsNumber(value) { return Number.isFinite(Number(value)) ? Number(value).toLocaleString(activeLocale === "en" ? "en-US" : activeLocale === "zh-Hans" ? "zh-CN" : "zh-TW") : "—"; }
function analyticsLabel(value) { return translateUiText(value, activeLocale); }
function renderGuildAnalytics(data) {
  const guild=data.guild||{}, counts=data.counts||{};
  const metrics=[["伺服器成員",guild.approximateMemberCount,"Discord 提供的約數"],["目前在線",guild.approximatePresenceCount,"Discord 提供的約數"],["伺服器加成",guild.boostCount,analyticsLabel("等級")+" "+formatAnalyticsNumber(guild.boostTier)],["工作人員",counts.activeStaff,"已同步且有效的帳戶"],["已配置身分組工作人員",counts.staffWithMappedRole,"已同步且有效的帳戶"],["身分組",counts.roles,"不包括 @everyone"],["頻道總數",counts.channels,"包括分類頻道"],["表情符號",counts.emojis,"伺服器表情符號"],["伺服器貼圖",counts.stickers,"伺服器貼圖"]];
  const metricMarkup=metrics.map(([label,value,note])=>'<article class="guild-analytics-metric"><span>'+analyticsLabel(label)+'</span><strong>'+(value===null||value===undefined?'—':formatAnalyticsNumber(value))+'</strong><small>'+analyticsLabel(note)+'</small></article>').join('');
  const channelLabels=[["text","文字"],["announcement","公告"],["voice","語音"],["stage","舞台"],["forum","論壇"],["media","媒體"],["category","分類"]];
  const channelTotal=channelLabels.reduce((sum,[key])=>sum+Number(counts[key]||0),0);
  const channelMarkup=channelLabels.map(([key,label])=>{const count=Number(counts[key]||0),width=channelTotal?Math.round(count/channelTotal*100):0;return '<div class="guild-analytics-bar-row"><span>'+analyticsLabel(label)+'</span><div class="guild-analytics-bar-track"><i style="width:'+width+'%"></i></div><b>'+formatAnalyticsNumber(count)+'</b></div>';}).join('');
  const roles=Array.isArray(data.staffRoles)?data.staffRoles:[];
  const roleMarkup=roles.length?roles.map(role=>{const color=Number(role.color)>0&&Number(role.color)<=0xFFFFFF?'#'+Number(role.color).toString(16).padStart(6,'0'):'var(--accent)';return '<div class="guild-analytics-role-row"><span><i style="background:'+color+'"></i><span data-locale-protect>'+escapeHtml(role.name)+'</span></span><b>'+formatAnalyticsNumber(role.staffCount)+'</b></div>';}).join(''):'<p class="muted tiny">'+analyticsLabel('尚未配置可統計的工作人員身分組。')+'</p>';
  const history=Array.isArray(data.history)?data.history.slice(-30):[];
  const maxMembers=Math.max(1,...history.map(item=>Number(item.members||0))),maxStaff=Math.max(1,...history.map(item=>Number(item.staff||0)));
  const historyMarkup=history.length?history.map(item=>{const date=String(item.date||'').slice(5),mw=Math.max(0,Math.min(100,Math.round(Number(item.members||0)/maxMembers*100))),sw=Math.max(0,Math.min(100,Math.round(Number(item.staff||0)/maxStaff*100)));return '<div class="guild-analytics-history-row"><time>'+escapeHtml(date)+'</time><div class="guild-analytics-history-bars"><span><i style="width:'+mw+'%"></i></span><span><i style="width:'+sw+'%"></i></span></div><b>'+formatAnalyticsNumber(item.members)+'</b></div>';}).join(''):'<p class="muted tiny">'+analyticsLabel('歷史資料累積中')+'</p>';
  const first=history[0],last=history[history.length-1],delta=first&&last&&first.members!==null&&last.members!==null?Number(last.members)-Number(first.members):null;
  const deltaText=delta===null?analyticsLabel('歷史資料累積中'):(delta>0?'+':'')+formatAnalyticsNumber(delta)+analyticsLabel("人");
  const verification=["無","低","中","高","最高"][Number(guild.verificationLevel)]||"未知";
  const features=(guild.features||[]).length?(guild.features||[]).map(feature=>'<span class="guild-analytics-feature" data-locale-protect>'+escapeHtml(String(feature).replaceAll('_',' ').toLowerCase())+'</span>').join(''):'<span class="muted tiny">—</span>';
  const content='<div class="guild-analytics-identity"><div><h3 data-locale-protect>'+escapeHtml(guild.name||'Discord Server')+'</h3><p class="muted tiny" data-locale-protect>'+escapeHtml(guild.description||'—')+'</p></div><span class="pill" data-locale-protect>'+escapeHtml(guild.preferredLocale||'—')+'</span></div>'+
    '<div class="guild-analytics-metrics">'+metricMarkup+'</div><div class="guild-analytics-columns"><section class="guild-analytics-card"><h3>'+analyticsLabel('頻道結構')+'</h3><div class="guild-analytics-bars">'+channelMarkup+'</div></section>'+
    '<section class="guild-analytics-card"><h3>'+analyticsLabel('工作人員身分組分布')+'</h3><p class="muted tiny">'+analyticsLabel('只計算網站已同步工作人員持有的已配置身分組；同一人可計入多個身分組。')+'</p><div class="guild-analytics-roles">'+roleMarkup+'</div></section></div>'+
    '<section class="guild-analytics-card guild-analytics-history"><div class="guild-analytics-history-head"><div><h3>'+analyticsLabel('成員人數趨勢')+'</h3><p class="muted tiny">'+analyticsLabel('每日快照')+' · '+analyticsLabel('每日首次查看時記錄一筆統計；最多保留 90 日。')+'</p></div><strong>'+deltaText+'</strong></div>'+
    '<div class="guild-analytics-history-legend"><span>'+analyticsLabel('伺服器成員')+'</span><span>'+analyticsLabel('工作人員')+'</span></div><div class="guild-analytics-history-list">'+historyMarkup+'</div></section>'+
    '<section class="guild-analytics-card"><h3>'+analyticsLabel('伺服器功能')+' · '+formatAnalyticsNumber((guild.features||[]).length)+'</h3><div class="guild-analytics-features">'+features+'</div><div class="guild-analytics-foot">'+analyticsLabel('驗證等級')+'：'+analyticsLabel(verification)+' · '+analyticsLabel('伺服器加成')+'：'+formatAnalyticsNumber(guild.boostCount)+' / Tier '+formatAnalyticsNumber(guild.boostTier)+(guild.maxMembers?' · '+analyticsLabel('上限')+' '+formatAnalyticsNumber(guild.maxMembers):'')+'</div></section>';
  $('#guild-analytics-content').innerHTML=content;
  $('#guild-analytics-updated').textContent=analyticsLabel('資料更新時間')+'：'+new Date(data.fetchedAt||Date.now()).toLocaleString(activeLocale==='en'?'en-US':activeLocale==='zh-Hans'?'zh-CN':'zh-TW',{timeZone:'Asia/Hong_Kong',hour12:false});
}
async function loadGuildAnalytics({force=false}={}) {
  if(!can('guild.analytics.view'))return;
  if(!force&&guildAnalyticsData&&Date.now()-guildAnalyticsLoadedAt<60000){renderGuildAnalytics(guildAnalyticsData);return guildAnalyticsData;}
  if(guildAnalyticsRequest)return guildAnalyticsRequest;
  $('#guild-analytics-content').innerHTML='<div class="empty">'+analyticsLabel('正在向 Discord 取得伺服器統計…')+'</div>';
  guildAnalyticsRequest=api('/api/guild-analytics'+(force?'?refresh=1':'')).then(data=>{guildAnalyticsData=data;guildAnalyticsLoadedAt=Date.now();renderGuildAnalytics(data);return data;}).finally(()=>{guildAnalyticsRequest=null;});
  return guildAnalyticsRequest;
}
async function loadOpsSessions(){
  if(!can("permissions.manage"))return;
  const data=await api("/api/ops/sessions");
  $("#active-sessions-list").innerHTML=(data.sessions||[]).length?data.sessions.map(item=>{
    const identity=item.nickname||item.global_name||item.username||item.discord_id,last=Number(item.last_seen_at||0)*1000;
    return logEmbed("有效登入摘要",item.role_title||"工作人員",logField("工作人員",identity)+logField("Discord ID",item.discord_id,true)+
      logField("登入工作階段數",String(item.session_count||0))+logField("最近活動",formatLogTime(last))+
      logField("最遲到期",formatLogTime(Number(item.latest_expiry||0)*1000)),last)+
      '<div class="simulator-actions"><button class="button secondary" data-revoke-sessions="'+escapeHtml(item.discord_id)+'">'+escapeHtml(translateUiText("撤銷此帳戶所有登入"))+'</button></div>';
  }).join(""):'<div class="empty">目前沒有有效的工作人員登入工作階段</div>';
}
let workspaceOverviewData = null;
let workspaceOverviewLoadedAt = 0;
let workspaceOverviewPromise = null;

function formatWorkspaceDate(value) {
  if (!value) return "";
  return String(value).slice(0,10).replaceAll("-","/");
}

function formatWorkspaceSyncTime(value) {
  if (!value) return "";
  try {
    const locale = activeLocale === "en" ? "en-GB" : activeLocale === "zh-Hans" ? "zh-CN" : "zh-TW";
    return new Intl.DateTimeFormat(locale, { hour:"2-digit", minute:"2-digit", timeZone:"Asia/Shanghai" }).format(new Date(value));
  } catch {
    return String(value).slice(11,16);
  }
}

function renderWorkspaceOverview() {
  const data = workspaceOverviewData;
  if (!data?.sections) return;
  const tasks = { ...(data.sections.tasks || {items:[]}), visible:!!data.sections.tasks?.visible && can("tasks.view") };
  const announcements = { ...(data.sections.announcements || {items:[]}), visible:!!data.sections.announcements?.visible && can("announcements.view") };
  const calendar = { ...(data.sections.calendar || {items:[]}), visible:!!data.sections.calendar?.visible && can("calendar.view") };
  const anyVisible = !!(tasks.visible || announcements.visible || calendar.visible);
  $("#workspace-overview-metrics").hidden = !anyVisible;
  $("#workspace-overview-grid").hidden = !anyVisible;
  if (!anyVisible) {
    $("#workspace-home-status").textContent = translateUiText("目前沒有開放可顯示的總覽項目。");
    return;
  }
  $("#workspace-task-metric").hidden = !tasks.visible;
  $("#workspace-overdue-metric").hidden = !tasks.visible;
  $("#workspace-unread-metric").hidden = !announcements.visible;
  $("#workspace-upcoming-metric").hidden = !calendar.visible;
  $("#workspace-tasks-section").hidden = !tasks.visible;
  $("#workspace-announcements-section").hidden = !announcements.visible;
  $("#workspace-calendar-section").hidden = !calendar.visible;

  if (tasks.visible) {
    $("#workspace-task-count").textContent = String(Number(tasks.openCount || 0));
    $("#workspace-overdue-count").textContent = String(Number(tasks.overdueCount || 0));
    $("#workspace-task-items").innerHTML = tasks.items.length ? tasks.items.map(item => {
      const overdue = !!item.due_date && item.due_date < data.date;
      const dueToday = item.due_date === data.date;
      const status = item.status === "in_progress" ? "處理中" : "待處理";
      const due = item.due_date
        ? '<span class="workspace-item-meta'+(overdue?' is-overdue':'')+'">'+escapeHtml(translateUiText(overdue ? "逾期" : dueToday ? "今天到期" : "截止日期"))+'：'+escapeHtml(formatWorkspaceDate(item.due_date))+'</span>'
        : '<span class="workspace-item-meta">'+escapeHtml(translateUiText("尚未設定期限"))+'</span>';
      return '<article class="workspace-overview-item"><div class="workspace-item-top"><span class="workspace-item-tag">'+escapeHtml(translateUiText(status))+'</span>'+ (overdue ? '<span class="workspace-item-tag is-overdue">'+escapeHtml(translateUiText("逾期"))+'</span>' : '') +'</div><button class="workspace-item-title" type="button" data-workspace-tab="tasks">'+escapeHtml(item.title)+'</button><div class="workspace-item-meta-row">'+due+'</div></article>';
    }).join("") : '<div class="workspace-overview-empty">'+escapeHtml(translateUiText("目前沒有待辦任務。"))+'</div>';
  }
  if (announcements.visible) {
    $("#workspace-unread-count").textContent = String(Number(announcements.unreadCount || 0));
    $("#workspace-announcement-items").innerHTML = announcements.items.length ? announcements.items.map(item => {
      const date = item.published_at ? formatWorkspaceDate(item.published_at) : "";
      return '<article class="workspace-overview-item"><div class="workspace-item-top">'+(item.is_pinned ? '<span class="workspace-item-tag">'+escapeHtml(translateUiText("置頂"))+'</span>' : '<span class="workspace-item-tag">'+escapeHtml(translateUiText("未讀公告"))+'</span>')+'</div><button class="workspace-item-title" type="button" data-workspace-tab="announcements">'+escapeHtml(item.title)+'</button>'+(date ? '<div class="workspace-item-meta">'+escapeHtml(date)+'</div>' : '')+'</article>';
    }).join("") : '<div class="workspace-overview-empty">'+escapeHtml(translateUiText("目前沒有未讀公告。"))+'</div>';
  }
  if (calendar.visible) {
    $("#workspace-upcoming-count").textContent = String(Number(calendar.upcomingCount || 0));
    $("#workspace-calendar-items").innerHTML = calendar.items.length ? calendar.items.map(item => {
      const category = ({meeting:"會議",event:"活動",deadline:"期限",other:"其他"})[item.category] || "行事曆項目";
      const time = item.all_day ? "全日" : [item.start_time,item.end_time].filter(Boolean).join("–");
      const meta = [formatWorkspaceDate(item.event_date),time,item.location].filter(Boolean).join(" · ");
      return '<article class="workspace-overview-item"><div class="workspace-item-top"><span class="workspace-item-tag">'+escapeHtml(translateUiText(category))+'</span></div><button class="workspace-item-title" type="button" data-workspace-tab="calendar">'+escapeHtml(item.title)+'</button><div class="workspace-item-meta">'+escapeHtml(meta)+'</div></article>';
    }).join("") : '<div class="workspace-overview-empty">'+escapeHtml(translateUiText("未來兩週沒有已安排的活動。"))+'</div>';
  }
  const status = $("#workspace-home-status");
  if (status) status.textContent = translateUiText("工作總覽同步時間") + " · " + formatWorkspaceSyncTime(data.generatedAt);
}

async function loadWorkspaceOverview({force = false} = {}) {
  if (workspaceOverviewPromise) return workspaceOverviewPromise;
  if (!force && workspaceOverviewData && Date.now() - workspaceOverviewLoadedAt < 15000) {
    renderWorkspaceOverview();
    return workspaceOverviewData;
  }
  const status = $("#workspace-home-status");
  if (status) status.textContent = translateUiText("正在載入工作總覽…");
  workspaceOverviewPromise = (async () => {
    try {
      const data = await api("/api/workspace/overview");
      workspaceOverviewData = data;
      workspaceOverviewLoadedAt = Date.now();
      renderWorkspaceOverview();
      return data;
    } catch (error) {
      if (status) status.textContent = translateUiText("工作總覽暫時無法載入：") + translateUiText(error?.message || "請稍後再試");
      throw error;
    } finally {
      workspaceOverviewPromise = null;
    }
  })();
  return workspaceOverviewPromise;
}

const panelLoadCache = new Map();
const panelLoadTtlMs = 30000;

function loadPanelWithCache(key, task, targetSelector) {
  const existing = panelLoadCache.get(key);
  if (existing?.promise) return existing.promise;
  if (existing && Date.now() - existing.loadedAt < panelLoadTtlMs) return Promise.resolve();
  const entry = { promise: null, loadedAt: 0 };
  entry.promise = Promise.resolve().then(task).then(() => {
    entry.loadedAt = Date.now();
  }).catch(error => {
    panelLoadCache.delete(key);
    const target = targetSelector ? $(targetSelector) : null;
    if (target) target.textContent = "載入失敗：" + (error.message || "請稍後重試");
  }).finally(() => { entry.promise = null; });
  panelLoadCache.set(key, entry);
  return entry.promise;
}

let notificationsData = { notifications: [], unreadCount: 0 };
function renderNotifications() {
  const container = $("#notifications-list");
  if (!container) return;
  const items = notificationsData.notifications || [];
  const navCount = $("#notification-nav-count");
  if (navCount) {
    navCount.textContent = String(notificationsData.unreadCount || 0);
    navCount.hidden = !(notificationsData.unreadCount > 0);
  }
  if (!items.length) {
    container.innerHTML = '<div class="empty">' + escapeHtml(translateUiText("目前沒有通知。")) + '</div>';
    return;
  }
  container.innerHTML = items.map(item => {
    const unread = !item.read_at;
    const type = item.type === "task_assigned" ? "任務指派" : item.type === "task_status" ? "任務進度更新" : item.type === "announcement_published" ? "公告" : "行事曆活動";
    const date = item.created_at ? window.formatUtc8DateTime(item.created_at) : "";
    return '<article class="notification-card' + (unread ? ' is-unread' : '') + '" data-notification-id="' + Number(item.id) + '">' +
      '<div class="notification-card-main"><div class="notification-card-meta"><span class="notification-type">' + escapeHtml(translateUiText(type)) + '</span><span class="notification-time">' + escapeHtml(date) + '</span></div>' +
      '<h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.body) + '</p><span class="notification-read-state">' + escapeHtml(translateUiText(unread ? "未讀" : "已讀")) + '</span></div>' +
      '<div class="notification-card-actions">' + (unread ? '<button class="button secondary compact" type="button" data-notification-action="read">' + escapeHtml(translateUiText("標記已讀")) + '</button>' : '') +
      '<button class="button secondary compact" type="button" data-notification-action="open">' + escapeHtml(translateUiText(item.target_tab === "announcements" ? "公告中心" : item.target_tab === "calendar" ? "團隊行事曆" : "開啟相關任務")) + '</button></div></article>';
  }).join("");
}
async function loadNotifications() {
  startNotificationRefresh();
  const data = await api("/api/notifications");
  notificationsData = data;
  renderNotifications();
  const status = $("#notifications-status");
  if (status) status.textContent = translateUiText("通知已更新。");
}
async function markNotificationRead(id) {
  await api("/api/notifications/" + encodeURIComponent(id) + "/read", { method:"POST", body:"{}" });
  await loadNotifications();
}

function setPlatformAdminStatus(message) {
  const node = $("#platform-admin-context");
  if (node) node.textContent = String(message || "");
}

function platformDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function platformDateValue(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("模組日期格式不正確。");
  return date.toISOString();
}

async function loadPlatformAdmin() {
  if (platformAdminBusy) return;
  platformAdminBusy = true;
  setPlatformAdminStatus("正在載入你可存取的社群…");
  try {
    const [tenantData, currentContext] = await Promise.all([
      api("/api/platform/tenants"),
      api("/api/platform/tenant/context").catch(() => null)
    ]);
    platformAdminTenants = Array.isArray(tenantData.tenants) ? tenantData.tenants : [];
    const select = $("#platform-community-select");
    const previous = currentContext?.tenant?.communityId || platformAdminContext?.tenant?.communityId || "";
    select.innerHTML = '<option value="">請選擇 Discord 社群</option>' +
      platformAdminTenants.map(tenant =>
        '<option value="' + escapeHtml(tenant.communityId) + '">' +
        escapeHtml(tenant.organizationName + " · " + tenant.communityName) + '</option>'
      ).join("");
    if (previous && platformAdminTenants.some(tenant => tenant.communityId === previous)) {
      select.value = previous;
      if (currentContext) {
        platformAdminContext = currentContext;
        await loadPlatformAdminCommunity();
      }
    } else {
      platformAdminContext = null;
      $("#platform-admin-content").hidden = true;
      setPlatformAdminStatus(platformAdminTenants.length
        ? "已找到 " + platformAdminTenants.length + " 個可存取社群，請選擇要管理的社群。"
        : "目前帳戶尚未加入任何已完成身分核實的平台社群。");
    }
    platformAdminLoaded = true;
  } catch (error) {
    setPlatformAdminStatus("載入平台社群失敗：" + error.message);
    throw error;
  } finally {
    platformAdminBusy = false;
  }
}

async function selectPlatformAdminCommunity() {
  const communityId = $("#platform-community-select").value;
  if (!communityId) {
    setPlatformAdminStatus("請先選擇 Discord 社群。");
    return;
  }
  const button = $("#platform-community-select-button");
  button.disabled = true;
  setPlatformAdminStatus("正在核實社群存取權…");
  try {
    await api("/api/platform/tenant/select", {
      method: "POST", body: JSON.stringify({ communityId })
    });
    platformAdminContext = await api("/api/platform/tenant/context");
    await loadPlatformAdminCommunity();
  } catch (error) {
    setPlatformAdminStatus("切換社群失敗：" + error.message);
    $("#platform-admin-content").hidden = true;
  } finally {
    button.disabled = false;
  }
}

async function loadPlatformAdminCommunity() {
  if (!platformAdminContext?.tenant?.communityId) {
    $("#platform-admin-content").hidden = true;
    return;
  }
  $("#platform-admin-content").hidden = false;
  const tenant = platformAdminTenants.find(item => item.communityId === platformAdminContext.tenant.communityId);
  setPlatformAdminStatus(
    (tenant ? tenant.organizationName + " · " + tenant.communityName : "已選擇社群") +
    (platformAdminContext.isOrganizationOwner ? " · 組織擁有人" : " · 一般成員")
  );
  $("#platform-roles-sync").hidden = !platformAdminContext.isOrganizationOwner;
  $("#platform-role-save").hidden = !platformAdminContext.isOrganizationOwner;
  $("#platform-support-save").hidden = !platformAdminContext.isOrganizationOwner &&
    !platformAdminContext.permissions?.includes("modules.manage");
  $("#platform-audit-refresh").hidden = !platformAdminContext.isOrganizationOwner;
  $("#platform-members-section").hidden = !platformAdminContext.isOrganizationOwner;
  $("#platform-organization-members-section").hidden = !platformAdminContext.isOrganizationOwner;
  $("#platform-community-lifecycle-section").hidden = !platformAdminContext.isOrganizationOwner;

  platformAuditCursorStack = [null];
  platformAuditPageIndex = 0;
  platformAuditHasNext = false;
  platformMemberCursorStack = [null];
  platformMemberPageIndex = 0;
  platformMemberHasNext = false;
  const results = await Promise.allSettled([
    api("/api/platform/community/roles"),
    api("/api/platform/community/modules"),
    platformAdminContext.isOrganizationOwner ? fetchPlatformAdminMembersPage(null) : Promise.resolve({ members: [], nextCursor: null }),
    platformAdminContext.isOrganizationOwner ? fetchPlatformAdminAuditPage(null) : Promise.resolve({ events: [], nextCursor: null })
  ]);
  if (results[0].status === "fulfilled") {
    platformAdminRoleDirty = false;
    platformAdminRoles = Array.isArray(results[0].value.roles) ? results[0].value.roles : [];
    renderPlatformAdminRoles();
  } else {
    platformAdminRoles = [];
    $("#platform-role-select").innerHTML = '<option value="">無法載入身分組</option>';
    $("#platform-role-permissions").innerHTML = '<p class="empty">' + escapeHtml(results[0].reason.message) + '</p>';
  }
  if (results[1].status === "fulfilled") {
    platformAdminModules = results[1].value.modules?.find(item => item.key === "support") || null;
    renderPlatformAdminModule();
  } else {
    $("#platform-module-status").textContent = "無法載入模組設定：" + results[1].reason.message;
  }
  if (results[2].status === "fulfilled") {
    platformAdminMembers = Array.isArray(results[2].value.members) ? results[2].value.members : [];
    renderPlatformAdminMembers();
    platformMemberHasNext = !!results[2].value.nextCursor;
    platformMemberCursorStack[1] = results[2].value.nextCursor || null;
    updatePlatformMemberPager();
  } else {
    platformAdminMembers = [];
    $("#platform-member-list").innerHTML = '<p class="empty">無法載入成員：' + escapeHtml(results[2].reason.message) + '</p>';
    platformMemberHasNext = false;
    updatePlatformMemberPager();
  }
  if (results[3].status === "fulfilled") {
    renderPlatformAdminAudit(results[3].value.events || []);
    platformAuditHasNext = !!results[3].value.nextCursor;
    platformAuditCursorStack[1] = results[3].value.nextCursor || null;
    updatePlatformAuditPager();
  } else {
    renderPlatformAdminAudit([]);
    platformAuditHasNext = false;
    updatePlatformAuditPager();
  }
  await refreshPlatformOrganizationMembers();
}

async function fetchPlatformOrganizationMembers(after = null) {
  const query = new URLSearchParams({ limit: "50" });
  if (after) query.set("after", after);
  return api("/api/platform/organization/members?" + query.toString());
}

function renderPlatformOrganizationMembers() {
  const target = $("#platform-organization-member-list");
  if (!platformOrganizationMembers.length) {
    target.innerHTML = '<p class="empty">' + escapeHtml(translateUiText("目前沒有組織成員。")) + '</p>';
    const emptyMore = $("#platform-organization-members-more");
    if (emptyMore) {
      emptyMore.hidden = true;
      emptyMore.disabled = true;
    }
    return;
  }
  target.innerHTML = platformOrganizationMembers.map(member => {
    const statusLabel = translateUiText(member.status === "active" ? "有效"
      : member.status === "suspended" ? "已暫停" : "已移除");
    const roleLabel = translateUiText(member.organizationRole === "owner" ? "組織擁有人"
      : member.organizationRole === "admin" ? "組織管理員" : "組織成員");
    const canRestore = member.status !== "active" && member.organizationRole !== "owner";
    return '<article class="record-card platform-audit-event"><div><strong>' +
      escapeHtml(member.discordUserId) + '</strong><p class="muted tiny">' +
      escapeHtml(roleLabel + " · " + statusLabel + " · " + member.activeCommunityCount + " " + translateUiText("個社群")) +
      '</p></div>' + (canRestore
        ? '<button class="button secondary" type="button" data-organization-member-restore="' +
          escapeHtml(member.discordUserId) + '">' + escapeHtml(translateUiText("恢復組織存取")) + '</button>'
        : '') + '</article>';
  }).join("");
  const more = $("#platform-organization-members-more");
  if (more) {
    more.hidden = !platformOrganizationMemberHasNext;
    more.disabled = platformOrganizationMemberLoading;
  }
}

async function refreshPlatformOrganizationMembers() {
  if (!platformAdminContext?.isOrganizationOwner) {
    platformOrganizationMembers = [];
    platformOrganizationMemberCursor = null;
    platformOrganizationMemberHasNext = false;
    renderPlatformOrganizationMembers();
    return;
  }
  const target = $("#platform-organization-member-list");
  const status = $("#platform-organization-members-status");
  platformOrganizationMemberLoading = true;
  try {
    const data = await fetchPlatformOrganizationMembers();
    platformOrganizationMembers = Array.isArray(data.members) ? data.members : [];
    platformOrganizationMemberCursor = data.nextCursor || null;
    platformOrganizationMemberHasNext = !!platformOrganizationMemberCursor;
    status.textContent = "";
  } catch (error) {
    platformOrganizationMembers = [];
    platformOrganizationMemberCursor = null;
    platformOrganizationMemberHasNext = false;
    target.innerHTML = '<p class="empty">' + escapeHtml(translateUiText("組織成員清單載入失敗：") + error.message) + '</p>';
  } finally {
    platformOrganizationMemberLoading = false;
    renderPlatformOrganizationMembers();
  }
}

async function loadMorePlatformOrganizationMembers() {
  if (platformOrganizationMemberLoading || !platformOrganizationMemberHasNext || !platformOrganizationMemberCursor) return;
  const status = $("#platform-organization-members-status");
  platformOrganizationMemberLoading = true;
  renderPlatformOrganizationMembers();
  try {
    const data = await fetchPlatformOrganizationMembers(platformOrganizationMemberCursor);
    const incoming = Array.isArray(data.members) ? data.members : [];
    const seen = new Set(platformOrganizationMembers.map(member => member.discordUserId));
    platformOrganizationMembers.push(...incoming.filter(member => !seen.has(member.discordUserId)));
    platformOrganizationMemberCursor = data.nextCursor || null;
    platformOrganizationMemberHasNext = !!platformOrganizationMemberCursor;
    status.textContent = "";
  } catch (error) {
    status.textContent = translateUiText("組織成員清單載入失敗：") + error.message;
  } finally {
    platformOrganizationMemberLoading = false;
    renderPlatformOrganizationMembers();
  }
}

async function handlePlatformOrganizationMemberAction(event) {
  const button = event.target.closest("button[data-organization-member-restore]");
  if (!button) return;
  const discordUserId = button.dataset.organizationMemberRestore;
  if (!/^\d{17,20}$/.test(discordUserId || "")) return;
  if (!confirm(translateUiText("確定恢復此成員的整個組織存取權？所有社群存取仍會保持暫停，直至逐一重新核實。"))) return;
  button.disabled = true;
  const status = $("#platform-organization-members-status");
  status.textContent = translateUiText("正在恢復組織存取…");
  try {
    await api("/api/platform/organization/members/" + encodeURIComponent(discordUserId) + "/restore", {
      method: "POST", body: "{}"
    });
    status.textContent = translateUiText("組織存取已恢復；各社群仍須重新核實。");
    await refreshPlatformOrganizationMembers();
    await refreshPlatformAdminMembers();
  } catch (error) {
    status.textContent = translateUiText("組織存取恢復失敗：") + error.message;
  } finally {
    button.disabled = false;
  }
}

function renderPlatformAdminRoles() {
  const select = $("#platform-role-select");
  const activeRoles = platformAdminRoles.filter(role => role.status === "active");
  const previous = platformAdminSelectedRoleId;
  select.innerHTML = '<option value="">選擇 Discord 身分組</option>' + platformAdminRoles.map(role =>
    '<option value="' + escapeHtml(role.roleId) + '"' + (role.status !== "active" ? " disabled" : "") + '>' +
    escapeHtml(role.name) + (role.status !== "active" ? "（已停用）" : "") + '</option>'
  ).join("");
  platformAdminSelectedRoleId = activeRoles.some(role => role.roleId === previous)
    ? previous : (activeRoles[0]?.roleId || "");
  select.value = platformAdminSelectedRoleId;
  renderPlatformAdminRolePermissions();
}

function renderPlatformAdminRolePermissions() {
  const role = platformAdminRoles.find(item => item.roleId === platformAdminSelectedRoleId);
  const target = $("#platform-role-permissions");
  if (!role) {
    target.innerHTML = '<p class="empty">目前社群尚未同步有效身分組。組織擁有人可先按「從 Discord 同步」。</p>';
    $("#platform-role-summary").textContent = "";
    $("#platform-role-save").disabled = true;
    return;
  }
  $("#platform-role-summary").textContent =
    role.name + " · Discord 職級 " + role.rank + " · " + (role.permissions?.length || 0) + " 項已授權權限";
  platformAdminRoleDraft = Object.fromEntries(PLATFORM_PERMISSION_CATALOG.map(([key]) =>
    [key, platformAdminRoleDirty && platformAdminSelectedRoleId === role.roleId
      ? Boolean(platformAdminRoleDraft[key]) : (role.permissions || []).includes(key)]
  ));
  target.innerHTML = PLATFORM_PERMISSION_CATALOG.map(([key, title, description]) =>
    '<label class="platform-permission-item"><input type="checkbox" data-platform-permission="' + key + '"' +
    (platformAdminRoleDraft[key] ? " checked" : "") +
    (!platformAdminContext?.isOrganizationOwner ? " disabled" : "") +
    '><span><strong>' + escapeHtml(title) + '</strong><small>' + escapeHtml(description) +
    '</small><code>' + escapeHtml(key) + '</code></span></label>'
  ).join("");
  $("#platform-role-save").disabled = !platformAdminContext?.isOrganizationOwner;
}

function renderPlatformAdminModule() {
  const module = platformAdminModules;
  if (!module) return;
  $("#platform-support-status").value = ["enabled", "disabled", "suspended"].includes(module.status) ? module.status : "disabled";
  $("#platform-support-category").value = module.configuration?.categoryId || "";
  $("#platform-support-starts").value = platformDateInput(module.startsAt);
  $("#platform-support-expires").value = platformDateInput(module.expiresAt);
  const configuredLabel = {
    enabled: "啟用", disabled: "停用", suspended: "暫停"
  }[module.status] || module.status;
  const effectiveLabel = {
    enabled: "啟用中", disabled: "已停用", suspended: "已暫停",
    scheduled: "尚未生效", expired: "已到期", invalid: "設定異常"
  }[module.effectiveStatus || module.status] || (module.effectiveStatus || module.status);
  const differs = (module.effectiveStatus || module.status) !== module.status;
  $("#platform-module-status").textContent = "實際狀態：" + effectiveLabel +
    (differs ? "（設定值：" + configuredLabel + "）" : "") +
    (module.updatedAt ? " · 最後更新 " + formatLogTime(module.updatedAt) : "");
}

async function fetchPlatformAdminMembersPage(cursor) {
  const query = new URLSearchParams({ limit: "50" });
  if (cursor) query.set("beforeId", cursor);
  return api("/api/platform/community/members?" + query.toString());
}

function renderPlatformAdminMembers() {
  const target = $("#platform-member-list");
  if (!platformAdminMembers.length) {
    target.innerHTML = '<p class="empty">' + escapeHtml(translateUiText("此社群尚未授權其他成員。輸入 Discord 使用者 ID 後，可核實並授予存取權。")) + '</p>';
    return;
  }
  target.innerHTML = platformAdminMembers.map(member => {
    const organizationActive = member.organizationStatus === "active";
    const effectiveActive = member.status === "active" && organizationActive;
    const statusLabel = translateUiText(!organizationActive ? "組織存取已暫停"
      : member.status === "active" ? "有效"
      : member.status === "suspended" ? "已暫停" : "已移除");
    const orgLabel = translateUiText(member.organizationRole === "owner" ? "組織擁有人"
      : member.organizationRole === "admin" ? "組織管理員" : "組織成員");
    const verifiedLabel = member.rolesVerifiedAt > 0
      ? formatLogTime(new Date(member.rolesVerifiedAt * 1000).toISOString())
      : translateUiText("尚未核實");
    const memberAction = !organizationActive ? "blocked"
      : effectiveActive ? "suspend" : "restore";
    const actionLabel = translateUiText(!organizationActive ? "組織存取已暫停"
      : effectiveActive ? "暫停存取" : "重新核實及恢復");
    const actionDisabled = !organizationActive || member.organizationRole === "owner";
    return '<article class="record-card platform-audit-event"><div><strong>' +
      escapeHtml(member.discordUserId) + '</strong><p class="muted tiny">' +
      escapeHtml(orgLabel + " · " + statusLabel + " · " + translateUiText("身分組核實") + " " + verifiedLabel) +
      '</p></div><button class="button secondary" type="button" data-platform-member-action="' +
      memberAction + '" data-platform-member-id="' + escapeHtml(member.discordUserId) + '"' +
      (actionDisabled ? " disabled" : "") +
      '>' + escapeHtml(actionLabel) + '</button></article>';
  }).join("");
}

function updatePlatformMemberPager() {
  const previous = $("#platform-member-prev");
  const next = $("#platform-member-next");
  const page = $("#platform-member-page");
  if (previous) previous.disabled = platformMemberPageIndex <= 0;
  if (next) next.disabled = !platformMemberHasNext;
  if (page) page.textContent = translateUiText("第") + " " + (platformMemberPageIndex + 1) + " " + translateUiText("頁");
}

async function changePlatformMemberPage(direction) {
  if (!platformAdminContext?.isOrganizationOwner) return;
  const nextIndex = platformMemberPageIndex + direction;
  if (nextIndex < 0 || (direction > 0 && !platformMemberHasNext)) return;
  const cursor = direction > 0
    ? platformMemberCursorStack[platformMemberPageIndex + 1] || platformMemberCursorStack[platformMemberPageIndex]
    : platformMemberCursorStack[nextIndex];
  const buttons = [$("#platform-member-prev"), $("#platform-member-next")].filter(Boolean);
  buttons.forEach(button => { button.disabled = true; });
  try {
    const data = await fetchPlatformAdminMembersPage(cursor);
    if (direction > 0) platformMemberCursorStack[nextIndex + 1] = data.nextCursor || null;
    platformMemberPageIndex = nextIndex;
    platformMemberHasNext = !!data.nextCursor;
    platformAdminMembers = Array.isArray(data.members) ? data.members : [];
    renderPlatformAdminMembers();
  } catch (error) {
    $("#platform-member-list").textContent = translateUiText("載入成員失敗：") + error.message;
  } finally {
    updatePlatformMemberPager();
  }
}

async function refreshPlatformAdminMembers() {
  platformMemberCursorStack = [null];
  platformMemberPageIndex = 0;
  const data = await fetchPlatformAdminMembersPage(null);
  platformMemberHasNext = !!data.nextCursor;
  platformMemberCursorStack[1] = data.nextCursor || null;
  platformAdminMembers = Array.isArray(data.members) ? data.members : [];
  renderPlatformAdminMembers();
  updatePlatformMemberPager();
}

async function grantPlatformCommunityMember(button) {
  const input = $("#platform-member-discord-id");
  const status = $("#platform-member-status");
  const discordUserId = input.value.trim();
  if (!/^\d{17,20}$/.test(discordUserId)) {
    status.textContent = translateUiText("請輸入有效的 17 至 20 位 Discord 使用者 ID。");
    input.focus();
    return;
  }
  button.disabled = true;
  status.textContent = translateUiText("正在向 Discord 核實成員身分…");
  try {
    const result = await api("/api/platform/community/members", {
      method: "POST",
      body: JSON.stringify({ discordUserId })
    });
    input.value = "";
    status.textContent = translateUiText("已核實 Discord 成員並授予此社群存取權；同步到 Bot 後即可使用已啟用模組。");
    await refreshPlatformAdminMembers();
  } catch (error) {
    status.textContent = translateUiText("授權未完成：") + error.message;
  } finally {
    button.disabled = false;
  }
}

async function handlePlatformCommunityMemberAction(event) {
  const button = event.target.closest("button[data-platform-member-action]");
  if (!button) return;
  const discordUserId = button.dataset.platformMemberId;
  const action = button.dataset.platformMemberAction;
  if (!/^\d{17,20}$/.test(discordUserId || "")) return;
  if (action !== "suspend" && action !== "restore") return;
  if (action === "suspend" && !confirm(translateUiText("確定暫停此成員在目前社群的平台存取權？這不會將他／她踢出 Discord 伺服器。"))) return;
  button.disabled = true;
  const status = $("#platform-member-status");
  status.textContent = translateUiText(action === "suspend" ? "正在暫停成員存取…" : "正在重新核實並恢復成員存取…");
  try {
    if (action === "suspend") {
      await api("/api/platform/community/members/" + encodeURIComponent(discordUserId) + "/suspend", {
        method: "POST", body: "{}"
      });
      status.textContent = translateUiText("已暫停此社群的成員存取權。");
    } else {
      await api("/api/platform/community/members", {
        method: "POST", body: JSON.stringify({ discordUserId })
      });
      status.textContent = translateUiText("已向 Discord 重新核實並恢復此社群的存取權。");
    }
    await refreshPlatformAdminMembers();
  } catch (error) {
    status.textContent = translateUiText("成員存取更新失敗：") + error.message;
  } finally {
    button.disabled = false;
  }
}

async function fetchPlatformAdminAuditPage(cursor) {
  const query = new URLSearchParams({ limit: "50" });
  if (cursor) query.set("beforeId", cursor);
  return api("/api/platform/community/audit?" + query.toString());
}

function updatePlatformAuditPager() {
  const previous = $("#platform-audit-prev");
  const next = $("#platform-audit-next");
  const page = $("#platform-audit-page");
  if (previous) previous.disabled = platformAuditPageIndex <= 0;
  if (next) next.disabled = !platformAuditHasNext;
  if (page) page.textContent = "第 " + (platformAuditPageIndex + 1) + " 頁";
}

async function changePlatformAuditPage(direction) {
  if (!platformAdminContext?.isOrganizationOwner) return;
  const nextIndex = platformAuditPageIndex + direction;
  if (nextIndex < 0) return;
  if (direction > 0 && !platformAuditHasNext) return;
  const cursor = direction > 0
    ? platformAuditCursorStack[platformAuditPageIndex + 1] || platformAuditCursorStack[platformAuditPageIndex]
    : platformAuditCursorStack[nextIndex];
  const buttons = [$("#platform-audit-prev"), $("#platform-audit-next")].filter(Boolean);
  buttons.forEach(button => { button.disabled = true; });
  try {
    const data = await fetchPlatformAdminAuditPage(cursor);
    if (direction > 0) {
      platformAuditCursorStack[nextIndex + 1] = data.nextCursor || null;
    }
    platformAuditPageIndex = nextIndex;
    platformAuditHasNext = !!data.nextCursor;
    renderPlatformAdminAudit(data.events || []);
  } catch (error) {
    $("#platform-audit-list").textContent = "載入審計紀錄失敗：" + error.message;
  } finally {
    updatePlatformAuditPager();
  }
}

function renderPlatformAdminAudit(events) {
  const target = $("#platform-audit-list");
  if (!events.length) {
    target.innerHTML = '<p class="empty">目前沒有可顯示的社群設定審計紀錄。</p>';
    return;
  }
  target.innerHTML = events.map(event =>
    '<article class="record-card platform-audit-event"><div><strong>' + escapeHtml(event.action) +
    '</strong><p class="muted tiny">' + escapeHtml(event.actorId) + ' · ' +
    escapeHtml(event.targetType + "：" + event.targetId) + '</p></div><time>' +
    escapeHtml(formatLogTime(event.createdAt)) + '</time><pre>' +
    escapeHtml(JSON.stringify(event.details || {}, null, 2)) + '</pre></article>'
  ).join("");
}

async function refreshPlatformAdminAudit() {
  platformAuditCursorStack = [null];
  platformAuditPageIndex = 0;
  const data = await fetchPlatformAdminAuditPage(null);
  platformAuditHasNext = !!data.nextCursor;
  platformAuditCursorStack[1] = data.nextCursor || null;
  renderPlatformAdminAudit(data.events || []);
  updatePlatformAuditPager();
}

async function syncPlatformAdminRoles(button) {
  button.disabled = true;
  $("#platform-role-status").textContent = "正在向 Discord 取得身分組…";
  try {
    const result = await api("/api/platform/community/roles/sync", { method: "POST", body: "{}" });
    $("#platform-role-status").textContent =
      "同步完成：新增／更新 " + result.syncedRoles + " 個，停用 " + result.disabledRoles + " 個。";
    await loadPlatformAdminCommunity();
  } catch (error) {
    $("#platform-role-status").textContent = "同步失敗：" + error.message;
  } finally {
    button.disabled = false;
  }
}

async function savePlatformAdminRolePermissions() {
  const role = platformAdminRoles.find(item => item.roleId === platformAdminSelectedRoleId);
  if (!role || !platformAdminContext?.isOrganizationOwner) return;
  const grants = { ...platformAdminRoleDraft };
  const button = $("#platform-role-save");
  button.disabled = true;
  $("#platform-role-status").textContent = "正在保存身分組權限…";
  try {
    await api("/api/platform/community/roles/" + encodeURIComponent(role.roleId) + "/permissions", {
      method: "PUT", body: JSON.stringify({ grants })
    });
    $("#platform-role-status").textContent = "已保存「" + role.name + "」的 " + Object.keys(grants).length + " 項權限。";
    platformAdminRoleDirty = false;
    await loadPlatformAdminCommunity();
  } catch (error) {
    $("#platform-role-status").textContent = "保存失敗：" + error.message;
    button.disabled = false;
  }
}

async function savePlatformSupportModule() {
  const button = $("#platform-support-save");
  const categoryId = $("#platform-support-category").value.trim();
  if (!/^\d{17,20}$/.test(categoryId)) {
    $("#platform-module-status").textContent = "請輸入有效的 Discord 分類頻道 ID。";
    return;
  }
  button.disabled = true;
  $("#platform-module-status").textContent = "正在向 Discord 核實分類頻道並保存設定…";
  try {
    const result = await api("/api/platform/community/modules/support", {
      method: "PUT",
      body: JSON.stringify({
        status: $("#platform-support-status").value,
        configuration: { categoryId },
        startsAt: platformDateValue($("#platform-support-starts").value),
        expiresAt: platformDateValue($("#platform-support-expires").value)
      })
    });
    platformAdminModules = result.module || {
      status: $("#platform-support-status").value,
      configuration: { categoryId }
    };
    $("#platform-module-status").textContent = "支援案件模組設定已保存，Discord 分類頻道核實成功。";
    await loadPlatformAdminCommunity();
  } catch (error) {
    $("#platform-module-status").textContent = "保存失敗：" + error.message;
    button.disabled = false;
  }
}

async function suspendPlatformAdminCommunity() {
  const button = $("#platform-community-suspend");
  if (!platformAdminContext?.isOrganizationOwner || !platformAdminContext?.tenant?.communityId) return;
  const tenant = platformAdminTenants.find(item => item.communityId === platformAdminContext.tenant.communityId);
  const communityName = tenant?.communityName || "目前 Discord 社群";
  if (!confirm(
    "確定暫停「" + communityName + "」？\n\n此操作會暫停該 Guild 的所有成員存取及已啟用模組，並同步至 Nightgod Bot。資料不會刪除。組織最後一個啟用中的 Guild 不可暫停。恢復需要重新核實流程。"
  )) return;

  button.disabled = true;
  $("#platform-community-lifecycle-status").textContent = "正在暫停社群並更新權限…";
  try {
    await api("/api/platform/organization/communities/suspend", {
      method: "POST",
      body: JSON.stringify({ communityId: platformAdminContext.tenant.communityId })
    });
    platformAdminContext = null;
    $("#platform-community-lifecycle-status").textContent = "社群已暫停；請選擇組織內另一個仍啟用的 Guild 繼續管理。";
    await loadPlatformAdmin();
  } catch (error) {
    $("#platform-community-lifecycle-status").textContent = "暫停失敗：" + error.message;
  } finally {
    button.disabled = false;
  }
}

function loadPanelForTab(tab) {
  if (simulationActive) {
    if (tab === "workspace-home") renderWorkspaceOverview();
    return;
  }
  if (tab === "workspace-home") {
    loadNotifications().catch(() => {});
    loadWorkspaceOverview().catch(() => {});
    return;
  }
  if (tab === "notifications") {
    loadNotifications().catch(() => {});
    return;
  }
  const standardPanels = {
    staff: ["staff", () => loadStaff(), "#staff-list"],
    contributions: ["contributions", () => loadContributions(), "#contribution-list"],
    tasks: ["tasks", () => loadTeamTasks(), "#tasks-list"],
    calendar: ["calendar", () => window.teamCalendar?.load(), "#calendar-events"],
    announcements: ["announcements", () => loadAnnouncements(), "#announcements-list"],
    suggestions: ["suggestions", () => loadSuggestions(), "#suggestion-list"],
    polls: ["polls", () => window.loadPolls(), "#poll-list"]
  };
  if (standardPanels[tab]) {
    const [key, task, target] = standardPanels[tab];
    if (tab === "contributions" && can("contributions.create")) {
      Promise.all([
        loadPanelWithCache("staff", () => loadStaff(), "#staff-list"),
        loadPanelWithCache(key, task, target)
      ]);
    } else {
      loadPanelWithCache(key, task, target);
    }
    return;
  }
  if (tab === "forum" && can("forum.view")) {
    loadForumMessages().catch(error => { setForumLoadStatus(translateUiText("載入失敗：") + (error?.message || "請稍後重試")); });
    if (!forumRefreshTimer) {
      forumRefreshCount = 0;
      forumRefreshTimer = setInterval(async () => {
        if (document.visibilityState !== "visible" || !$("#forum-panel") || $("#forum-panel").hidden || forumRefreshInFlight) return;
        forumRefreshInFlight = true;
        forumRefreshCount += 1;
        try {
          // 每 15 秒只拉取新訊息；每 20 次（約 5 分鐘）完整同步一次，以更新他人編輯／刪除的舊訊息。
          await loadForumMessages({ incremental: forumRefreshCount % 20 !== 0 });
        } catch {}
        finally { forumRefreshInFlight = false; }
      }, 15000);
    }
    return;
  }
  if (tab === "permissions" && can("permissions.manage")) {
    loadPanelWithCache("permissions", () => loadPermissionManagement(), "#permissions-manager-list");
    return;
  }
  if (tab === "platform-admin") {
    loadPlatformAdmin().catch(error => setPlatformAdminStatus(error.message));
    return;
  }
  if (tab === "guild-analytics" && can("guild.analytics.view")) {
    loadGuildAnalytics().catch(error => {
      $("#guild-analytics-content").textContent = "載入失敗：" + (error.message || "請稍後重試");
    });
    return;
  }
  if (!can("permissions.manage")) return;
  const tasks = {
    simulator: () => loadPermissionSimulator(),
    "ops-logs": () => loadOpsLogs(),
    sessions: () => loadOpsSessions()
  };
  const key = tab === "simulator" ? "simulator" : tab === "ops-logs" ? "logs" : tab === "sessions" ? "sessions" : null;
  const target = tab === "simulator" ? "#simulator-content" : tab === "ops-logs" ? "#ops-logs-summary" : "#active-sessions-list";
  if (!key) return;
  // 營運頁面沿用共用 30 秒快取，避免永久保留已完成的 Promise，令資料長期不更新。
  if (tab === "ops-logs") renderOpsPerformance();
  loadPanelWithCache("ops-" + key, tasks[tab], target);
}

async function loadOpsLogs(){
  if(!can("permissions.manage"))return;
  if (opsLogsRequestController) opsLogsRequestController.abort();
  const refreshButton = $("#ops-logs-refresh");
  const refreshStatus = $("#ops-logs-refresh-status");
  if (refreshButton) {
    refreshButton.disabled = true;
    refreshButton.textContent = "載入中…";
    refreshButton.setAttribute("aria-busy", "true");
  }
  if (refreshStatus) refreshStatus.textContent = translateUiText("正在更新日誌…");
  const controller = new AbortController();
  opsLogsRequestController = controller;
  const requestId = ++opsLogsRequestSequence;
  try {
    const data=await api("/api/ops/logs?"+new URLSearchParams({visitorsPage:opsLogsPages.visitors,usersPage:opsLogsPages.users,loginsPage:opsLogsPages.logins,activitiesPage:opsLogsPages.activities,auditsPage:opsLogsPages.audits,securityPage:opsLogsPages.security,...opsLogsFilters,sort:$("#ops-log-sort")?.value||"desc"}).toString(), { signal: controller.signal });
    if (controller.signal.aborted || requestId !== opsLogsRequestSequence) return;
  const t=data.totals||{};
  $("#ops-logs-summary").textContent=translateUiText("符合目前條件：訪客 "+(t.visitors||0)+" · 登入用戶 "+(t.users||0)+" · 登入事件 "+(t.logins||0)+" · 操作 "+(t.activities||0)+" · 審計 "+(t.audits||0)+" · 安全／錯誤 "+(t.security||0));
  if ($("#ops-log-monitoring-disclosure")?.open) loadOpsMonitoring(true).catch(() => {});
  Object.entries(t).forEach(([key,count])=>{const node=document.querySelector('[data-log-count="'+key+'"]');if(node)node.textContent=String(count);});
  $("#visitor-tracking-list").innerHTML=(data.visitors||[]).length?data.visitors.map(item=>renderVisitorRecord(item,false)).join(""):'<div class="empty">尚無未登入訪客紀錄</div>';
  $("#signed-in-visitor-list").innerHTML=(data.users||[]).length?data.users.map(item=>renderVisitorRecord(item,true)).join(""):'<div class="empty">尚無登入用戶訪問紀錄</div>';
  $("#login-logs").innerHTML=(data.logins||[]).length?data.logins.map(item=>{
    const title=LOG_EVENT_NAMES[item.event_type]||"登入事件",result=Number(item.status_code)>=400?"失敗／遭拒":item.event_type==="login_success"?"成功":"已處理";
    return logEmbed(title,"登入",logIdentityFields("使用者",item)+logField("登入功能",humanLogRoute(item.route||""))+logField("驗證結果",result+"（"+(item.status_code??"—")+"）"),item.created_at,item.details);
  }).join(""):'<div class="empty">尚無登入紀錄</div>';
  $("#system-activity-logs").innerHTML=(data.activities||[]).length?data.activities.map(item=>{
    const name=LOG_EVENT_NAMES[item.event_type]||"系統操作",status=Number(item.status_code),result=status>=200&&status<300?"成功":status>=400?"遭拒／失敗":"已處理";
    return logEmbed(name,"操作",logIdentityFields("操作者",item)+logField("操作方式",LOG_VALUE_NAMES[item.method]||item.method||"—")+logField("操作功能",humanLogRoute(item.route||""))+logField("處理結果",result+"（"+(item.status_code??"—")+"）"),item.created_at,item.details);
  }).join(""):'<div class="empty">尚無操作紀錄</div>';
  $("#detailed-audit-logs").innerHTML=(data.audits||[]).length?data.audits.map(item=>{
    const name=LOG_EVENT_NAMES[item.action]||"管理操作";
    return logEmbed(name,"審計",logIdentityFields("操作者",item)+(item.target_discord_id?logIdentityFields("目標使用者",item,"target"):"")+logField("操作類型",item.action)+logField("操作詳情",humanLogDetails(item.details)||"—"),item.created_at,item.details);
  }).join(""):'<div class="empty">尚無詳細審計紀錄</div>';
  $("#security-logs").innerHTML=(data.security||[]).length?data.security.map(item=>{
    const name=LOG_EVENT_NAMES[item.event_type]||"安全事件";
    return logEmbed(name,"安全／錯誤",logIdentityFields("相關使用者",item)+logField("請求方式",item.method||"—")+logField("功能路徑",humanLogRoute(item.route||""))+logField("HTTP 狀態碼",String(item.status_code??"—"))+logField("錯誤詳情",humanLogDetails(item.details)||"—"),item.created_at,item.details);
  }).join(""):'<div class="empty">尚無安全或系統錯誤紀錄</div>';
  ["visitors","users","logins","activities","audits","security"].forEach(key=>renderLogPager(data,key));
    if (refreshStatus) {
      const updatedAt = new Date().toISOString();
      refreshStatus.textContent = translateUiText("最後更新：") + (window.formatUtc8DateTime ? window.formatUtc8DateTime(updatedAt) : updatedAt);
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (refreshStatus) refreshStatus.textContent = "更新失敗，請重試";
    throw error;
  } finally {
    if (opsLogsRequestController === controller) {
      opsLogsRequestController = null;
      if (refreshButton) {
        refreshButton.disabled = false;
        refreshButton.textContent = "重新整理";
        refreshButton.removeAttribute("aria-busy");
      }
      if (controller.signal.aborted && refreshStatus) refreshStatus.textContent = "更新已取消";
    }
  }
}
const PERMISSION_LABELS = {
  "dashboard.view":"進入工作區",
  "guild.analytics.view":"查看伺服器分析",
  "staff.view":"查看工作人員列表","staff.manage":"管理工作人員","staff.update_basic":"修改基本資料",
  "contributions.view":"查看貢獻紀錄","contributions.create":"新增貢獻紀錄","contributions.edit":"修改貢獻紀錄","contributions.delete":"永久刪除貢獻紀錄","contributions.review":"審核貢獻紀錄","contributions.return":"回退貢獻紀錄",
  "suggestions.view":"查看建議","suggestions.create":"提交建議","suggestions.review":"審批建議","suggestions.audit":"查看建議審批歷史","suggestions.delete":"刪除建議",
  "polls.view":"查看投票","polls.create":"建立投票","polls.manage":"管理投票狀態","polls.vote":"參與投票","polls.delete":"刪除投票",
  "audit.view":"查看審計紀錄","permissions.manage":"管理網站權限及營運工具",
  "forum.view":"查看交流論壇","forum.create":"發送論壇訊息","forum.edit":"修改自己的論壇訊息","forum.delete":"刪除自己的論壇訊息","forum.moderate":"管理所有人的論壇訊息",
  "tasks.view":"查看團隊任務","tasks.create":"建立團隊任務","tasks.manage":"管理所有團隊任務",
  "calendar.view":"查看團隊行事曆","calendar.create":"建立行事曆項目","calendar.manage":"管理團隊行事曆",
  "announcements.view":"查看公告中心","announcements.create":"發布公告","announcements.manage":"管理及封存所有公告"
};
const PERMISSION_GROUPS = {
  dashboard:"工作區",guild:"伺服器分析",staff:"工作人員",contributions:"貢獻紀錄",suggestions:"建議中心",polls:"投票中心",forum:"交流論壇",audit:"審計",permissions:"營運管理",tasks:"團隊任務",calendar:"團隊行事曆",announcements:"公告中心"
};
const PERMISSION_GROUP_DESCRIPTIONS = {
  dashboard:"登入後進入工作區所需的基本權限。",
  guild:"查看 Discord 伺服器概況及統計資料。",
  staff:"查看名冊，以及修改工作人員資料。",
  contributions:"新增、查看、修改及審核工作貢獻。",
  suggestions:"提交建議，以及審批或查看建議紀錄。",
  polls:"建立投票、參與投票及管理投票狀態。",
  forum:"閱讀論壇、發送訊息及管理內容。",
  audit:"查看管理操作及審計紀錄。",
  permissions:"管理網站權限、登入工作階段及營運工具。",
  tasks:"查看、建立及管理團隊共同任務。",
  calendar:"查看團隊安排、建立活動及管理出席回覆。",
  announcements:"發布團隊公告、管理置頂及封存，並查看個人已讀狀態。"
};
function permissionDraftDirty() {
  return Object.keys(permissionDraftOriginal).some(key => permissionDraftGrants[key] !== permissionDraftOriginal[key]);
}
function beginPermissionDraft(roleId) {
  const grants = new Map(permissionManagementData.grants.filter(item => item.role_id === roleId).map(item => [item.permission, Number(item.granted) === 1]));
  permissionDraftRoleId = roleId;
  permissionDraftOriginal = Object.fromEntries(permissionManagementData.permissions.map(permission => [permission, !!grants.get(permission)]));
  permissionDraftGrants = { ...permissionDraftOriginal };
}
function updatePermissionSummary() {
  const summary = $("#permissions-summary");
  if (!summary || !permissionManagementData) return;
  const total = permissionManagementData.permissions.length;
  const enabled = Object.values(permissionDraftGrants).filter(Boolean).length;
  summary.textContent = translateUiText("已開放 " + enabled + " / " + total + " 項權限");
  const save = $("#permissions-save");
  if (save) save.disabled = !permissionDraftDirty();
  const status = $("#permissions-manager-status");
  if (status && permissionDraftDirty()) status.textContent = translateUiText("有尚未保存的變更。保存後才會套用。");
}
function renderPermissionManagement() {
  if (!permissionManagementData) return;
  const roleId = $("#permissions-role").value;
  const role = permissionManagementData.roles[roleId];
  if (!role) return;
  if (permissionDraftRoleId !== roleId) beginPermissionDraft(roleId);
  const query = ($("#permissions-search")?.value || "").trim().toLocaleLowerCase();
  const enabledOnly = !!$("#permissions-enabled-only")?.checked;
  const grouped = new Map();
  for (const permission of permissionManagementData.permissions) {
    const prefix = permission.split(".")[0] || "other";
    const label = PERMISSION_LABELS[permission] || permission;
    if (enabledOnly && !permissionDraftGrants[permission]) continue;
    if (query && ![label, permission, PERMISSION_GROUPS[prefix] || prefix].some(value => String(value).toLocaleLowerCase().includes(query))) continue;
    if (!grouped.has(prefix)) grouped.set(prefix, []);
    grouped.get(prefix).push(permission);
  }
  $("#permissions-role-hint").textContent = (role.description || translateUiText("這些設定控制此 Discord 身分組在網站內可以使用的功能。")) + " " + translateUiText("只影響網站權限，不會修改 Discord 身分組本身。");
  const enabled = Object.values(permissionDraftGrants).filter(Boolean).length;
  $("#permissions-summary").textContent = translateUiText("已開放 " + enabled + " / " + permissionManagementData.permissions.length + " 項權限");
  $("#permissions-manager-list").innerHTML = grouped.size ? [...grouped.entries()].map(([group, items]) => {
    const granted = items.filter(permission => permissionDraftGrants[permission]).length;
    return `
      <section class="permission-manager-group">
        <div class="permission-manager-group-head">
          <div><h3>${escapeHtml(translateUiText(PERMISSION_GROUPS[group] || group))}</h3><p>${escapeHtml(translateUiText(PERMISSION_GROUP_DESCRIPTIONS[group] || ""))}</p></div>
          <span class="permission-group-count">${granted} / ${items.length}</span>
        </div>
        <div class="permission-manager-grid">${items.map(permission => {
          const protectedGrant = permission === "permissions.manage";
          const grantedNow = !!permissionDraftGrants[permission];
          return `<label class="permission-manager-item ${grantedNow ? "is-enabled" : ""}">
            <span class="permission-manager-copy"><b>${escapeHtml(translateUiText(PERMISSION_LABELS[permission] || permission))}</b><small>${escapeHtml(grantedNow ? translateUiText("已開放") : translateUiText("未開放"))}</small></span>
            <span class="permission-switch-wrap">${protectedGrant ? `<span class="permission-protected" title="${escapeHtml(translateUiText("此項由系統保護，不能在此修改。"))}">${escapeHtml(translateUiText("受保護"))}</span>` : ""}
              <input type="checkbox" role="switch" aria-label="${escapeHtml(translateUiText(PERMISSION_LABELS[permission] || permission))}" data-managed-permission="${escapeHtml(permission)}" ${grantedNow ? "checked" : ""} ${protectedGrant ? "disabled" : ""}>
            </span>
          </label>`;
        }).join("")}</div>
      </section>`;
  }).join("") : '<div class="empty">' + escapeHtml(translateUiText("沒有符合條件的權限。")) + '</div>';
  updatePermissionSummary();
}
async function loadPermissionManagement() {
  const data = await api("/api/ops/permissions");
  permissionManagementData = data;
  permissionDraftRoleId = null;
  const select = $("#permissions-role");
  const previous = select.value;
  select.innerHTML = Object.entries(data.roles).map(([id, role]) =>
    `<option value="${escapeHtml(id)}">${escapeHtml(translateUiText(role.title))}</option>`
  ).join("");
  if (data.roles[previous]) select.value = previous;
  renderPermissionManagement();
  $("#permissions-manager-status").textContent = translateUiText("選擇需要開放的功能，完成後按「保存變更」。");
}

function taskStatusLabel(status) {
  return status === "completed" ? "已完成" : status === "in_progress" ? "處理中" : "待處理";
}
function renderTeamTasks() {
  const container = $("#tasks-list");
  if (!container) return;
  const query = ($("#tasks-search")?.value || "").trim().toLocaleLowerCase();
  const filter = $("#tasks-filter")?.value || teamTasksFilter;
  const me = currentStaff?.discordId || "";
  const filtered = (teamTasksData.tasks || []).filter(task => {
    if (filter === "mine" && task.assignee_discord_id !== me && task.created_by_discord_id !== me) return false;
    if (filter === "open" && task.status !== "open") return false;
    if (filter === "in_progress" && task.status !== "in_progress") return false;
    if (filter === "completed" && task.status !== "completed") return false;
    if (query && ![task.title, task.description, task.assignee_name, task.creator_name].some(value => String(value || "").toLocaleLowerCase().includes(query))) return false;
    return true;
  });
  const counts = {
    all: (teamTasksData.tasks || []).length,
    open: (teamTasksData.tasks || []).filter(task => task.status === "open").length,
    in_progress: (teamTasksData.tasks || []).filter(task => task.status === "in_progress").length,
    completed: (teamTasksData.tasks || []).filter(task => task.status === "completed").length
  };
  const countNode = $("#tasks-summary");
  if (countNode) countNode.textContent = translateUiText("共 " + counts.all + " 項任務") + " · " + translateUiText("待處理") + " " + counts.open + " · " + translateUiText("處理中") + " " + counts.in_progress + " · " + translateUiText("已完成") + " " + counts.completed;
  if (!filtered.length) {
    container.innerHTML = '<div class="empty">' + escapeHtml(translateUiText(query || filter !== "all" ? "沒有符合條件的任務。" : "目前沒有團隊任務，可以建立第一項任務。")) + '</div>';
    return;
  }
  container.innerHTML = filtered.map(task => {
    const status = taskStatusLabel(task.status);
    const canUpdate = can("tasks.manage") || task.assignee_discord_id === me || task.created_by_discord_id === me;
    const nextStatus = task.status === "open" ? "in_progress" : task.status === "in_progress" ? "completed" : "open";
    const actionLabel = task.status === "open" ? "開始處理" : task.status === "in_progress" ? "標記完成" : "重新開啟";
    return `<article class="team-task-card" data-task-id="${task.id}">
      <div class="team-task-main">
        <div class="team-task-title-row"><h3>${escapeHtml(task.title)}</h3><span class="team-task-status status-${escapeHtml(task.status)}">${escapeHtml(translateUiText(status))}</span></div>
        ${task.description ? `<p class="team-task-description">${escapeHtml(task.description)}</p>` : ""}
        <div class="team-task-meta">
          <span>${escapeHtml(translateUiText("負責人"))}：${escapeHtml(task.assignee_name || translateUiText("尚未指派"))}</span>
          <span>${escapeHtml(translateUiText("建立者"))}：${escapeHtml(task.creator_name || "—")}</span>
          ${task.due_date ? `<span>${escapeHtml(translateUiText("截止日期"))}：${escapeHtml(task.due_date)}</span>` : ""}
        </div>
      </div>
      <div class="team-task-actions">
        ${canUpdate && task.status !== "completed" ? `<button class="button secondary compact" type="button" data-task-action="status" data-next-status="${nextStatus}">${escapeHtml(translateUiText(actionLabel))}</button>` : ""}
        ${canUpdate && task.status === "completed" ? `<button class="button secondary compact" type="button" data-task-action="status" data-next-status="open">${escapeHtml(translateUiText("重新開啟"))}</button>` : ""}
        ${can("tasks.manage") ? `<button class="button danger compact" type="button" data-task-action="delete">${escapeHtml(translateUiText("刪除"))}</button>` : ""}
      </div>
    </article>`;
  }).join("");
}
async function loadTeamTasks() {
  if (!can("tasks.view")) return;
  const data = await api("/api/tasks");
  teamTasksData = data;
  const assignee = $("#tasks-assignee");
  if (assignee) {
    const selected = assignee.value;
    assignee.innerHTML = '<option value="">' + escapeHtml(translateUiText("不指定負責人")) + '</option>' + (data.staff || []).map(person => {
      const name = person.nickname || person.global_name || person.username || person.discord_id;
      return `<option value="${escapeHtml(person.discord_id)}">${escapeHtml(name)}</option>`;
    }).join("");
    if ((data.staff || []).some(person => person.discord_id === selected)) assignee.value = selected;
  }
  $("#task-create-card").hidden = !can("tasks.create");
  workspaceOverviewLoadedAt = 0;
  renderTeamTasks();
}

let announcementsData = { announcements: [], canCreate: false, canManage: false };
let announcementsFilter = "active";
function renderAnnouncements() {
  const container = $("#announcements-list");
  if (!container) return;
  const query = ($("#announcements-search")?.value || "").trim().toLocaleLowerCase();
  const filter = $("#announcements-filter")?.value || announcementsFilter;
  const rows = (announcementsData.announcements || []).filter(item => {
    const expired = item.expires_at && new Date(item.expires_at + "T23:59:59Z").getTime() < Date.now();
    if (filter === "active" && (item.status !== "published" || expired)) return false;
    if (filter === "unread" && (item.status !== "published" || expired || item.read_at)) return false;
    if (query && ![item.title,item.body,item.creator_name].some(v => String(v || "").toLocaleLowerCase().includes(query))) return false;
    return true;
  });
  if (!rows.length) {
    container.innerHTML = '<div class="empty">' + escapeHtml(translateUiText(query || filter !== "active" ? "尚未有符合條件的公告。" : "目前沒有公告。")) + '</div>';
    return;
  }
  container.innerHTML = rows.map(item => {
    const expired = item.expires_at && new Date(item.expires_at + "T23:59:59Z").getTime() < Date.now();
    const status = item.status === "draft" ? "草稿" : item.status === "archived" ? "已封存" : expired ? "已到期" : "已發布";
    const date = item.published_at || item.created_at;
    return `<article class="announcement-card" data-announcement-id="${item.id}">
      <div class="announcement-card-head"><div><div class="announcement-tags">${item.is_pinned ? '<span class="announcement-tag pinned">'+escapeHtml(translateUiText("置頂"))+'</span>' : ''}<span class="announcement-tag">${escapeHtml(translateUiText(status))}</span><span class="announcement-tag">${escapeHtml(translateUiText(item.read_at ? "已讀" : "未讀"))}</span></div><h3>${escapeHtml(item.title)}</h3></div></div>
      <div class="announcement-body">${escapeHtml(item.body).replace(/\n/g,"<br>")}</div>
      <div class="announcement-meta"><span>${escapeHtml(item.creator_name || "—")}</span><span>${escapeHtml(date ? String(date).replace("T"," ").slice(0,16) : "")}</span>${item.expires_at ? '<span>'+escapeHtml(translateUiText("自動下架日期（可留空）"))+'：'+escapeHtml(item.expires_at)+'</span>' : ''}</div>
      <div class="announcement-actions">
        ${item.status === "published" && !expired && !item.read_at ? '<button class="button secondary compact" data-announcement-action="read">'+escapeHtml(translateUiText("標記已讀"))+'</button>' : ''}
        ${announcementsData.canManage ? (item.is_pinned ? '<button class="button secondary compact" data-announcement-action="unpin">'+escapeHtml(translateUiText("取消置頂"))+'</button>' : '<button class="button secondary compact" data-announcement-action="pin">'+escapeHtml(translateUiText("設為置頂"))+'</button>') : ''}
        ${announcementsData.canManage && item.status !== "published" ? '<button class="button secondary compact" data-announcement-action="publish">'+escapeHtml(translateUiText("重新發布"))+'</button>' : ''}
        ${announcementsData.canManage && item.status === "published" ? '<button class="button danger compact" data-announcement-action="archive">'+escapeHtml(translateUiText("封存公告"))+'</button>' : ''}
      </div>
    </article>`;
  }).join("");
}
async function loadAnnouncements() {
  if (!can("announcements.view")) return;
  announcementsData = await api("/api/announcements");
  $("#announcement-create-card").hidden = !announcementsData.canCreate;
  workspaceOverviewLoadedAt = 0;
  renderAnnouncements();
}
function setForumLoadStatus(message = "") {
  const status = $("#forum-load-status");
  if (!status) return;
  status.textContent = message;
  status.hidden = !message;
}

function captureForumScrollState(container) {
  const rect = container.getBoundingClientRect();
  const messages = [...container.querySelectorAll("[data-forum-id]:not([hidden])")];
  const anchor = messages.find(node => node.getBoundingClientRect().bottom > rect.top + 1);
  const anchorRect = anchor?.getBoundingClientRect();
  return {
    loaded: container.dataset.hasLoaded === "true",
    sort: $("#forum-sort")?.value || "oldest",
    scrollTop: container.scrollTop,
    nearTop: container.scrollTop <= 64,
    nearBottom: container.scrollHeight - container.scrollTop - container.clientHeight <= 96,
    anchorId: anchor?.dataset.forumId || null,
    anchorOffset: anchorRect ? anchorRect.top - rect.top : null
  };
}

function restoreForumScrollState(container, state, options = {}) {
  const sort = $("#forum-sort")?.value || "oldest";
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  if (!state?.loaded || options.scrollToLatest) {
    container.scrollTop = sort === "newest" ? 0 : maxScroll;
    return;
  }
  if ((state.sort || sort) === "oldest" && state.nearBottom) {
    container.scrollTop = maxScroll;
    return;
  }
  if ((state.sort || sort) === "newest" && state.nearTop) {
    container.scrollTop = 0;
    return;
  }
  if (state.anchorId !== null && state.anchorOffset !== null) {
    const anchor = container.querySelector('[data-forum-id="' + state.anchorId + '"]');
    if (anchor && !anchor.hidden) {
      const containerTop = container.getBoundingClientRect().top;
      const nextOffset = anchor.getBoundingClientRect().top - containerTop;
      container.scrollTop = Math.max(0, Math.min(maxScroll, container.scrollTop + nextOffset - state.anchorOffset));
      return;
    }
  }
  container.scrollTop = Math.max(0, Math.min(maxScroll, state.scrollTop));
}

function applyForumFilters() {
  const container = $("#forum-messages");
  if (!container) return;
  const query = ($("#forum-search")?.value || "").trim().toLocaleLowerCase();
  const sort = $("#forum-sort")?.value || "oldest";
  container.querySelector(".forum-filter-empty")?.remove();
  const messages = [...container.querySelectorAll("[data-forum-id]")];
  messages.sort((a, b) => {
    const delta = Number(a.dataset.forumId) - Number(b.dataset.forumId);
    return sort === "newest" ? -delta : delta;
  });
  messages.forEach(node => {
    container.appendChild(node);
    node.hidden = !!query && !(node.textContent || "").toLocaleLowerCase().includes(query);
  });
  const visibleCount = messages.filter(node => !node.hidden).length;
  if (query && visibleCount === 0) {
    const empty = document.createElement("div");
    empty.className = "empty forum-filter-empty";
    empty.textContent = translateUiText("找不到符合搜尋條件的訊息");
    container.appendChild(empty);
  }
  const count = $("#forum-result-count");
  if (count) count.textContent = query
    ? "符合搜尋：" + visibleCount + " 則"
    : "顯示 " + messages.length + " 則";
}

function forumMessageMarkup(message) {
  const own = message.author_discord_id === currentStaff.discordId;
  const author = message.nickname || message.global_name || message.username || message.author_discord_id;
  const canEdit = can("forum.moderate") || (own && can("forum.edit"));
  const canDelete = can("forum.moderate") || (own && can("forum.delete"));
  const editLabel = escapeHtml(translateUiText("修改"));
  const deleteLabel = escapeHtml(translateUiText("刪除"));
  return '<article class="forum-message" data-forum-id="' + Number(message.id) + '">' +
    '<div class="forum-message-head">' + avatar({globalName:author,username:author,avatar:message.avatar}) +
    '<div class="forum-message-author"><div class="forum-author-name"><b>' + escapeHtml(author) + '</b>' +
    roleBadgeMarkup(message.roleIds) + '</div><small>' + escapeHtml(message.author_discord_id) + ' · ' +
    escapeHtml(formatLogTime(message.created_at)) + (message.updated_at ? ' · ' + escapeHtml(translateUiText("已編輯")) : '') +
    '</small></div></div><p class="forum-message-content" data-locale-protect>' +
    escapeHtml(message.content) + '</p>' +
    (canEdit || canDelete ? '<div class="forum-message-actions">' +
      (canEdit ? '<button class="button secondary compact" data-forum-action="edit" type="button" aria-label="' + editLabel + '">' + editLabel + '</button>' : '') +
      (canDelete ? '<button class="button danger compact" data-forum-action="delete" type="button" aria-label="' + deleteLabel + '">' + deleteLabel + '</button>' : '') +
      '</div>' : '') + '</article>';
}

async function loadForumMessages(options = {}) {
  const container = $("#forum-messages");
  if (!container) return;
  const requestId = ++forumLoadRequestSequence;
  const incremental = options.incremental === true;
  const scrollState = captureForumScrollState(container);
  let afterId = 0;
  if (incremental) container.querySelectorAll("[data-forum-id]").forEach(node => {
    afterId = Math.max(afterId, Number(node.dataset.forumId) || 0);
  });
  const path = incremental && afterId > 0 ? "/api/forum/messages?afterId=" + encodeURIComponent(afterId) : "/api/forum/messages";
  const forumCacheKey = "ng-forum-messages:" + String(currentStaff?.discordId || "staff");
  if (container.dataset.hasLoaded === "true") setForumLoadStatus(translateUiText("正在更新…"));

  try {
    if (!incremental) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(forumCacheKey) || "null");
        if (cached && Date.now() - cached.savedAt < 300000 && Array.isArray(cached.messages)) {
          const signature = JSON.stringify(cached.messages.map(message => [message.id, message.updated_at || message.created_at]));
          if (container.dataset.renderSignature !== signature) {
            container.innerHTML = cached.messages.length ? cached.messages.map(forumMessageMarkup).join("") : '<div class="empty">論壇目前還沒有訊息，發送第一則訊息吧。</div>';
            container.dataset.renderSignature = signature;
            applyForumFilters();
          }
          container.dataset.hasLoaded = "true";
          restoreForumScrollState(container, scrollState);
        }
      } catch {}
    }

    const data = await api(path);
    if (requestId !== forumLoadRequestSequence) return;
    if (Array.isArray(data.roles)) staffRoleOptions = data.roles;
    const messages = data.messages || [];

    if (incremental && afterId > 0) {
      if (messages.length) {
        container.querySelector(".forum-filter-empty")?.remove();
        container.insertAdjacentHTML("beforeend", messages.map(forumMessageMarkup).join(""));
        let messageNodes = container.querySelectorAll("[data-forum-id]");
        while (messageNodes.length > 100) {
          let oldest = null, oldestId = Infinity;
          messageNodes.forEach(node => {
            const id = Number(node.dataset.forumId) || 0;
            if (id < oldestId) { oldest = node; oldestId = id; }
          });
          oldest?.remove();
          messageNodes = container.querySelectorAll("[data-forum-id]");
        }
        applyForumFilters();
        container.dataset.hasLoaded = "true";
        restoreForumScrollState(container, scrollState, { scrollToLatest: options.scrollToLatest });
      } else {
        container.dataset.hasLoaded = "true";
      }
      setForumLoadStatus();
      return;
    }

    const forumSignature = JSON.stringify(messages.map(message => [message.id, message.updated_at || message.created_at]));
    if (container.dataset.renderSignature !== forumSignature) {
      container.innerHTML = messages.length
        ? messages.map(forumMessageMarkup).join("")
        : '<div class="empty">論壇目前還沒有訊息，發送第一則訊息吧。</div>';
      container.dataset.renderSignature = forumSignature;
    }
    try { sessionStorage.setItem(forumCacheKey, JSON.stringify({ savedAt: Date.now(), messages: messages.slice(-100) })); } catch {}
    applyForumFilters();
    container.dataset.hasLoaded = "true";
    restoreForumScrollState(container, scrollState, { scrollToLatest: options.scrollToLatest });
    setForumLoadStatus();
  } catch (error) {
    if (requestId !== forumLoadRequestSequence) return;
    setForumLoadStatus(translateUiText("載入失敗：") + (error?.message || "請稍後重試"));
    throw error;
  }
}

async function runPanelRefresh(button, action, statusNode = null) {
  if (!button || button.disabled) return;
  const original = translateUiText(button.textContent || "重新整理");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = translateUiText("載入中…");
  if (statusNode) statusNode.textContent = translateUiText("正在更新最新紀錄");
  try {
    await action();
    if (statusNode) statusNode.textContent = translateUiText("最後更新：") + (window.formatUtc8DateTime ? window.formatUtc8DateTime(Date.now()) : translateUiText("已更新"));
  } catch (error) {
    if (statusNode) statusNode.textContent = translateUiText("更新失敗：") + translateUiText(error?.message || "請稍後再試");
    throw error;
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = original;
  }
}

let notificationRefreshTimer = null;
function startNotificationRefresh() {
  if (notificationRefreshTimer !== null) return;
  notificationRefreshTimer = window.setInterval(() => {
    if (document.visibilityState === "visible" && !simulationActive) {
      loadNotifications().catch(() => {});
    }
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !simulationActive) {
      loadNotifications().catch(() => {});
    }
  });
}
function bindNotificationEvents() {
  $("#notifications-refresh")?.addEventListener("click", () => loadNotifications().catch(error => {
    $("#notifications-status").textContent = translateUiText("載入失敗：") + (error.message || "請稍後再試");
  }));
  $("#notifications-read-all")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api("/api/notifications/read-all", { method:"POST", body:"{}" });
      await loadNotifications();
      $("#notifications-status").textContent = translateUiText("全部通知已標記為已讀。");
    } catch (error) {
      $("#notifications-status").textContent = error.message || "操作失敗";
    } finally { button.disabled = false; }
  });
  $("#notifications-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-notification-action]");
    if (!button) return;
    const card = button.closest("[data-notification-id]");
    const id = Number(card?.dataset.notificationId);
    if (!Number.isSafeInteger(id) || id < 1) return;
    if (button.dataset.notificationAction === "read") {
      button.disabled = true;
      try { await markNotificationRead(id); }
      catch (error) { $("#notifications-status").textContent = error.message || "操作失敗"; button.disabled = false; }
      return;
    }
    if (button.dataset.notificationAction === "open") {
      const item = notificationsData.notifications.find(row => Number(row.id) === id);
      if (item && !item.read_at) {
        try { await markNotificationRead(id); } catch {}
      }
      switchTab(item?.target_tab === "announcements" ? "announcements" : item?.target_tab === "calendar" ? "calendar" : "tasks");
    }
  });
}

let globalSearchTimer = null;
let globalSearchRequest = 0;
function renderGlobalSearchResults(results) {
  const container = $("#global-search-results");
  if (!container) return;
  if (!results.length) {
    container.innerHTML = '<div class="empty">' + escapeHtml(translateUiText("找不到符合的內容。")) + '</div>';
    return;
  }
  container.innerHTML = results.map(item => {
    const kind = item.kind === "task" ? "任務" : item.kind === "announcement" ? "公告" : "行事曆";
    return '<button class="global-search-result" type="button" data-search-tab="' + escapeHtml(item.target_tab) + '">' +
      '<span class="global-search-result-main"><span class="global-search-result-title">' + escapeHtml(item.title) + '</span>' +
      '<span class="global-search-result-snippet">' + escapeHtml(item.snippet || "") + '</span></span>' +
      '<span class="global-search-result-kind">' + escapeHtml(translateUiText(kind)) + '</span></button>';
  }).join("");
}
async function runGlobalSearch(query) {
  const requestId = ++globalSearchRequest;
  const status = $("#global-search-status");
  if (status) status.textContent = translateUiText("正在搜尋…");
  try {
    const data = await api("/api/search?q=" + encodeURIComponent(query));
    if (requestId !== globalSearchRequest) return;
    renderGlobalSearchResults(data.results || []);
    if (status) status.textContent = data.results?.length ? "" : translateUiText("找不到符合的內容。");
  } catch (error) {
    if (requestId !== globalSearchRequest) return;
    if (status) status.textContent = error.message || "搜尋暫時無法使用。";
    $("#global-search-results").replaceChildren();
  }
}
function openGlobalSearch() {
  const dialog = $("#global-search-dialog");
  if (!dialog || $("#dashboard").hidden) return;
  if (!dialog.open) dialog.showModal();
  const input = $("#global-search-input");
  input.value = "";
  $("#global-search-results").replaceChildren();
  $("#global-search-status").textContent = translateUiText("輸入關鍵字即可搜尋你有權查看的內容。");
  input.focus();
}
function bindGlobalSearchEvents() {
  const dialog = $("#global-search-dialog");
  $("#global-search-open")?.addEventListener("click",openGlobalSearch);
  $("#global-search-close")?.addEventListener("click",() => dialog?.close());
  $("#global-search-input")?.addEventListener("input",event => {
    const query = String(event.currentTarget.value || "").trim().slice(0,80);
    if (globalSearchTimer !== null) window.clearTimeout(globalSearchTimer);
    globalSearchRequest += 1;
    if (query.length < 2) {
      $("#global-search-results").replaceChildren();
      $("#global-search-status").textContent = translateUiText("請輸入至少兩個字元。");
      return;
    }
    globalSearchTimer = window.setTimeout(() => runGlobalSearch(query),250);
  });
  $("#global-search-input")?.addEventListener("keydown",event => {
    if (event.key === "Enter") {
      const first = $("#global-search-results [data-search-tab]");
      if (first) { event.preventDefault(); first.click(); }
    }
  });
  $("#global-search-results")?.addEventListener("click",event => {
    const result = event.target.closest("[data-search-tab]");
    if (!result) return;
    const tab = result.dataset.searchTab;
    if (!canViewDashboardTab(tab)) return;
    dialog?.close();
    switchTab(tab);
  });
  dialog?.addEventListener("click",event => {
    if (event.target === dialog) dialog.close();
  });
  document.addEventListener("keydown",event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openGlobalSearch();
    }
  });
}

function bindEvents() {
  bindGlobalSearchEvents();
  bindNotificationEvents();
  $("#workspace-home-refresh")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    button.setAttribute("aria-busy","true");
    try { await loadWorkspaceOverview({force:true}); }
    catch {}
    finally { button.disabled = false; button.removeAttribute("aria-busy"); }
  });
  $("#workspace-home-panel")?.addEventListener("click", event => {
    const button = event.target.closest("[data-workspace-tab]");
    if (!button) return;
    const tab = button.dataset.workspaceTab;
    if (!canViewDashboardTab(tab)) return;
    if (tab === "tasks") {
      teamTasksFilter = "mine";
      if ($("#tasks-filter")) $("#tasks-filter").value = "mine";
    } else if (tab === "announcements") {
      announcementsFilter = "unread";
      if ($("#announcements-filter")) $("#announcements-filter").value = "unread";
    } else if (tab === "calendar") {
      if ($("#calendar-filter")) $("#calendar-filter").value = "upcoming";
    }
    switchTab(tab);
    if (tab === "tasks") renderTeamTasks();
    if (tab === "announcements") renderAnnouncements();
    if (tab === "calendar") window.teamCalendar?.render?.();
  });
  $("#user-menu-toggle")?.addEventListener("click", event => {
    event.stopPropagation();
    const panel = $("#user-menu-panel");
    const opening = panel.hidden;
    panel.hidden = !opening;
    $("#user-menu-toggle").setAttribute("aria-expanded", String(opening));
    if (opening) {
      const themePicker = $("#user-menu-theme");
      if (themePicker) themePicker.value = document.documentElement.dataset.theme || "dark";
      const languagePicker = $("#user-menu-language");
      if (languagePicker) languagePicker.value = activeLocale;
    }
  });
  $("#user-menu-logout")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    const status = $("#user-menu-status");
    button.disabled = true;
    status.textContent = "正在安全登出…";
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      try {
        sessionStorage.removeItem("ng-session-ui-verified");
        sessionStorage.removeItem("ng-dashboard-tab");
      } catch {}
      window.location.replace("/");
    } catch (error) {
      status.textContent = "登出失敗：" + error.message;
      button.disabled = false;
    }
  });
  document.addEventListener("click", event => {
    if (!event.target.closest("#user-slot")) {
      const panel = $("#user-menu-panel");
      if (panel) panel.hidden = true;
      $("#user-menu-toggle")?.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      const panel = $("#user-menu-panel");
      if (panel) panel.hidden = true;
      $("#user-menu-toggle")?.setAttribute("aria-expanded", "false");
    }
  });
  const monitoringDisclosure = $("#ops-log-monitoring-disclosure");
  monitoringDisclosure?.addEventListener("toggle", () => {
    if (monitoringDisclosure.open) {
      loadOpsMonitoring().catch(() => {
        const alerts = $("#ops-log-alerts");
        if (alerts) alerts.textContent = "安全監察資料暫時無法載入，請重新整理。";
      });
    }
  });
  $("#platform-admin-refresh")?.addEventListener("click", () => {
    platformAdminContext = null;
    loadPlatformAdmin().catch(error => setPlatformAdminStatus(error.message));
  });
  $("#platform-community-select-button")?.addEventListener("click", selectPlatformAdminCommunity);
  $("#platform-community-select")?.addEventListener("change", event => {
    $("#platform-community-select-button").disabled = !event.currentTarget.value;
  });
  $("#platform-role-select")?.addEventListener("change", event => {
    platformAdminSelectedRoleId = event.currentTarget.value;
    platformAdminRoleDirty = false;
    platformAdminRoleDraft = {};
    renderPlatformAdminRolePermissions();
  });
  $("#platform-role-permissions")?.addEventListener("change", event => {
    const input = event.target.closest("input[data-platform-permission]");
    if (!input) return;
    platformAdminRoleDraft[input.dataset.platformPermission] = input.checked;
    platformAdminRoleDirty = true;
    $("#platform-role-save").disabled = !platformAdminContext?.isOrganizationOwner;
    $("#platform-role-status").textContent = "有尚未保存的權限變更。";
  });
  $("#platform-role-save")?.addEventListener("click", savePlatformAdminRolePermissions);
  $("#platform-roles-sync")?.addEventListener("click", event => syncPlatformAdminRoles(event.currentTarget));
  $("#platform-support-save")?.addEventListener("click", savePlatformSupportModule);
  $("#platform-community-suspend")?.addEventListener("click", suspendPlatformAdminCommunity);
  $("#platform-member-grant")?.addEventListener("click", event => grantPlatformCommunityMember(event.currentTarget));
  $("#platform-member-discord-id")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("#platform-member-grant")?.click();
    }
  });
  $("#platform-member-list")?.addEventListener("click", handlePlatformCommunityMemberAction);
  $("#platform-organization-member-list")?.addEventListener("click", handlePlatformOrganizationMemberAction);
  $("#platform-organization-members-refresh")?.addEventListener("click", refreshPlatformOrganizationMembers);
  $("#platform-organization-members-more")?.addEventListener("click", loadMorePlatformOrganizationMembers);
  $("#platform-member-prev")?.addEventListener("click", () => changePlatformMemberPage(-1));
  $("#platform-member-next")?.addEventListener("click", () => changePlatformMemberPage(1));
  $("#platform-audit-prev")?.addEventListener("click", () => changePlatformAuditPage(-1));
  $("#platform-audit-next")?.addEventListener("click", () => changePlatformAuditPage(1));
  $("#platform-audit-refresh")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try { await refreshPlatformAdminAudit(); }
    catch (error) { $("#platform-audit-list").textContent = "載入審計紀錄失敗：" + error.message; }
    finally { button.disabled = false; }
  });
  $("#permissions-role")?.addEventListener("change", event => {
    const previous = permissionDraftRoleId;
    if (previous && permissionDraftDirty() && !confirm(translateUiText("目前有未保存的變更，切換身分組會放棄這些變更。是否繼續？"))) {
      event.currentTarget.value = previous;
      return;
    }
    permissionDraftRoleId = null;
    renderPermissionManagement();
  });
  $("#permissions-search")?.addEventListener("input", renderPermissionManagement);
  $("#permissions-enabled-only")?.addEventListener("change", renderPermissionManagement);
  $("#permissions-manager-list")?.addEventListener("change", event => {
    const input = event.target.closest("input[data-managed-permission]");
    if (!input) return;
    permissionDraftGrants[input.dataset.managedPermission] = input.checked;
    renderPermissionManagement();
  });
  $("#permissions-refresh")?.addEventListener("click", event => runPanelRefresh(event.currentTarget, loadPermissionManagement).catch(error => alert(translateUiText(error.message))));
  $("#permissions-save")?.addEventListener("click", async () => {
    const roleId = $("#permissions-role").value;
    const role = permissionManagementData?.roles?.[roleId];
    if (!role || !permissionDraftDirty()) return;
    const grants = { ...permissionDraftGrants };
    if (!confirm(translateUiText("確定保存「" + role.title + "」的網站權限變更？"))) return;
    const button = $("#permissions-save"); button.disabled = true; $("#permissions-manager-status").textContent = translateUiText("保存中…");
    try {
      await api("/api/ops/permissions/" + encodeURIComponent(roleId), { method:"PUT", body:JSON.stringify({grants}) });
      await loadPermissionManagement();
      $("#permissions-manager-status").textContent = translateUiText("保存成功；已更新 " + Object.keys(grants).length + " 項權限。");
    } catch(error) { $("#permissions-manager-status").textContent = translateUiText(error.message); button.disabled = false; }
  });
  $("#announcements-refresh")?.addEventListener("click", event => runPanelRefresh(event.currentTarget, loadAnnouncements, $("#announcements-status")).catch(error => alert(translateUiText(error.message))));
  $("#announcements-filter")?.addEventListener("change", event => { announcementsFilter = event.currentTarget.value; renderAnnouncements(); });
  $("#announcements-search")?.addEventListener("input", renderAnnouncements);
  $("#announcement-create-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget, buttons = [...form.querySelectorAll('button[type="submit"]')], status = $("#announcement-create-status");
    const title = $("#announcement-title").value.trim(), body = $("#announcement-body").value.trim(), expiresAt = $("#announcement-expires").value;
    const publish = event.submitter?.dataset.announcementSubmit !== "draft";
    if (!title || !body) { status.textContent = translateUiText("請輸入公告標題及內容。"); return; }
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = translateUiText(publish ? "正在發布公告…" : "正在儲存草稿…");
    try {
      await api("/api/announcements", {method:"POST",body:JSON.stringify({title,body,expiresAt,publish})});
      form.reset(); status.textContent = translateUiText(publish ? "公告已建立並發布。" : "公告草稿已儲存。"); await loadAnnouncements();
    } catch(error) { status.textContent = translateUiText("公告發布失敗：") + translateUiText(error.message); }
    finally { buttons.forEach(button => { button.disabled = false; }); }
  });
  $("#announcements-list")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-announcement-action]"), card = button?.closest("[data-announcement-id]");
    if (!button || !card || button.disabled) return;
    const id = card.dataset.announcementId, action = button.dataset.announcementAction;
    if (action === "archive" && !confirm(translateUiText("確定封存這則公告？"))) return;
    button.disabled = true;
    try {
      if (action === "read") await api("/api/announcements/" + encodeURIComponent(id) + "/read", {method:"POST"});
      else await api("/api/announcements/" + encodeURIComponent(id), {method:"PATCH",body:JSON.stringify({action})});
      await loadAnnouncements();
    } catch(error) { alert(translateUiText(error.message)); button.disabled = false; }
  });
  $("#tasks-refresh")?.addEventListener("click", event => runPanelRefresh(event.currentTarget, loadTeamTasks, $("#tasks-refresh-status")).catch(error => alert(translateUiText(error.message))));
  $("#tasks-filter")?.addEventListener("change", event => { teamTasksFilter = event.currentTarget.value; renderTeamTasks(); });
  $("#tasks-search")?.addEventListener("input", renderTeamTasks);
  $("#task-create-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const status = $("#task-create-status");
    const title = $("#task-title").value.trim();
    const description = $("#task-description").value.trim();
    const assigneeDiscordId = $("#tasks-assignee").value;
    const dueDate = $("#tasks-due-date").value;
    if (!title) { status.textContent = translateUiText("請輸入任務標題。"); return; }
    button.disabled = true;
    status.textContent = translateUiText("正在建立任務…");
    try {
      await api("/api/tasks", { method:"POST", body:JSON.stringify({title,description,assigneeDiscordId,dueDate}) });
      form.reset();
      status.textContent = translateUiText("任務已建立。");
      await loadTeamTasks();
    } catch (error) {
      status.textContent = translateUiText(error.message);
    } finally {
      button.disabled = false;
    }
  });
  $("#tasks-list")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-task-action]");
    const card = button?.closest("[data-task-id]");
    if (!button || !card || button.disabled) return;
    const id = card.dataset.taskId;
    button.disabled = true;
    try {
      if (button.dataset.taskAction === "status") {
        await api("/api/tasks/" + encodeURIComponent(id), { method:"PATCH", body:JSON.stringify({status:button.dataset.nextStatus}) });
      } else if (button.dataset.taskAction === "delete") {
        if (!confirm(translateUiText("確定刪除這項任務？此操作不能復原。"))) return;
        await api("/api/tasks/" + encodeURIComponent(id), { method:"DELETE" });
      }
      await loadTeamTasks();
    } catch (error) {
      alert(translateUiText(error.message));
      button.disabled = false;
    }
  });
  $("#forum-refresh")?.addEventListener("click", event => runPanelRefresh(event.currentTarget, () => loadForumMessages()).catch(error => alert(translateUiText(error.message))));
  $("#forum-search")?.addEventListener("input", applyForumFilters);
  $("#forum-sort")?.addEventListener("change", () => {
    applyForumFilters();
    const container = $("#forum-messages");
    container.scrollTop = $("#forum-sort").value === "newest" ? 0 : container.scrollHeight;
  });
  $("#forum-latest")?.addEventListener("click", () => {
    const container = $("#forum-messages");
    if ($("#forum-sort")) $("#forum-sort").value = "oldest";
    applyForumFilters();
    container.scrollTop = container.scrollHeight;
  });
  $("#forum-message-input")?.addEventListener("input", () => {
    const counter = $("#forum-character-count");
    if (counter) counter.textContent = $("#forum-message-input").value.length + " / 2,000";
  });
  $("#forum-compose")?.addEventListener("submit", async event => {
    event.preventDefault();
    const input = $("#forum-message-input"), button = $("#forum-send"), status = $("#forum-message-status");
    const content = input.value.trim(); if (!content) return;
    button.disabled = true; status.textContent = "發送中…";
    try { await api("/api/forum/messages", {method:"POST",body:JSON.stringify({content})}); input.value = ""; status.textContent = "已發送"; await loadForumMessages({ scrollToLatest: true }); }
    catch(error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  $("#forum-messages")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-forum-action]");
    if (!button || button.disabled) return;
    const article = button.closest("[data-forum-id]");
    const id = article?.dataset.forumId;
    if (!id) return;
    const action = button.dataset.forumAction;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      if (action === "edit") {
        const current = article.querySelector(".forum-message-content")?.textContent || "";
        const content = prompt(translateUiText("修改論壇訊息："), current);
        if (content === null) return;
        if (!content.trim() || content.length > 2000) throw new Error(translateUiText("訊息不可留空或超過 2,000 字。"));
        await api("/api/forum/messages/" + id, {method:"PATCH",body:JSON.stringify({content})});
      } else if (action === "delete") {
        if (!confirm(translateUiText("確定刪除這則論壇訊息？"))) return;
        await api("/api/forum/messages/" + id, {method:"DELETE"});
      }
      await loadForumMessages();
    } catch(error) {
      alert(translateUiText(error.message));
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      }
    }
  });
  const applyContributionFilters = async () => {
    try { await loadContributions(1); }
    catch (error) { alert(translateUiText(error.message)); }
  };
  const runContributionSearch = () => {
    clearTimeout(recordSearchTimers.contributions);
    applyContributionFilters();
  };
  $("#contrib-category")?.addEventListener("change", () => {
    const isOther = $("#contrib-category").value === "其他";
    $("#contrib-category-other-wrap").hidden = !isOther;
    if (isOther) $("#contrib-category-other").focus();
    else $("#contrib-category-other").value = "";
  });
  $("#contribution-filter")?.addEventListener("click", runContributionSearch);
  $("#contribution-search")?.addEventListener("input", () => scheduleRecordSearch("contributions", applyContributionFilters));
  $("#contribution-search")?.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); runContributionSearch(); }
  });
  $("#contribution-status")?.addEventListener("change", runContributionSearch);
  $("#contribution-category-filter")?.addEventListener("change", runContributionSearch);
  $("#contribution-clear")?.addEventListener("click", () => {
    $("#contribution-search").value = "";
    $("#contribution-status").value = "all";
    $("#contribution-category-filter").value = "all";
    runContributionSearch();
  });
  $("#contribution-prev")?.addEventListener("click", () => loadContributions(Math.max(1, contributionPage - 1)).catch(error => alert(translateUiText(error.message))));
  $("#contribution-next")?.addEventListener("click", () => loadContributions(contributionPage + 1).catch(error => alert(translateUiText(error.message))));
  ["staff-sort-field", "staff-sort-direction"].forEach(id => {
    $("#" + id)?.addEventListener("change", renderStaffRoster);
  });
  $("#staff-role-filter")?.addEventListener("change", renderStaffRoster);
  $("#staff-role-filter-clear")?.addEventListener("click", () => {
    $("#staff-role-filter")?.querySelectorAll('input[data-role-filter]').forEach(input => { input.checked = false; });
    renderStaffRoster();
  });
  $("#ops-logs-expand")?.addEventListener("click",()=>{
    document.querySelectorAll("#ops-logs-panel .ops-log-group").forEach(group=>group.open=true);
  });
  $("#ops-logs-collapse")?.addEventListener("click",()=>{
    document.querySelectorAll("#ops-logs-panel .ops-log-group").forEach(group=>group.open=false);
  });
  $("#ops-logs-refresh")?.addEventListener("click", event => runPanelRefresh(event.currentTarget, loadOpsLogs, $("#ops-logs-refresh-status")).catch(error => alert(translateUiText(error.message))));
  $("#ops-performance-clear")?.addEventListener("click", clearOpsPerformance);
  $("#ops-performance-disclosure")?.addEventListener("toggle", event => {
    if (event.currentTarget.open) renderOpsPerformance();
  });
  ["ops-log-q","ops-log-discord-id","ops-log-event-type"].forEach(id => {
    $("#"+id)?.addEventListener("keydown", event => {
      if(event.key==="Enter") $("#ops-log-search")?.click();
    });
  });
  $("#ops-log-sort")?.addEventListener("change", async () => { Object.keys(opsLogsPages).forEach(key=>opsLogsPages[key]=1); try { await loadOpsLogs(); } catch(error) { alert(translateUiText(error.message)); } });
  $("#ops-log-search")?.addEventListener("click", async () => {
    opsLogsFilters.q=$("#ops-log-q").value.trim();
    opsLogsFilters.discordId=$("#ops-log-discord-id").value.trim();
    opsLogsFilters.eventType=$("#ops-log-event-type").value.trim();
    opsLogsFilters.from=$("#ops-log-from").value;
    opsLogsFilters.to=$("#ops-log-to").value;
    if(opsLogsFilters.from && opsLogsFilters.to && opsLogsFilters.from>opsLogsFilters.to) {
      alert(translateUiText("開始日期不可遲於結束日期。")); return;
    }
    Object.keys(opsLogsPages).forEach(key=>opsLogsPages[key]=1);
    updateOpsLogFilterCount();
    try { await loadOpsLogs(); } catch(error) { alert(translateUiText(error.message)); }
  });
  $("#ops-log-clear")?.addEventListener("click", async () => {
    Object.keys(opsLogsFilters).forEach(key=>opsLogsFilters[key]="");
    ["q","discord-id","event-type","from","to"].forEach(key=>{
      const node=$("#ops-log-"+key); if(node) node.value="";
    });
    Object.keys(opsLogsPages).forEach(key=>opsLogsPages[key]=1);
    updateOpsLogFilterCount();
    try { await loadOpsLogs(); } catch(error) { alert(translateUiText(error.message)); }
  });
  $("#ops-log-export")?.addEventListener("click", () => {
    const from=$("#ops-log-from").value, to=$("#ops-log-to").value;
    if(!from || !to) { alert(translateUiText("匯出前請選擇開始及結束日期。")); return; }
    if(from>to) { alert(translateUiText("開始日期不可遲於結束日期。")); return; }
    const params=new URLSearchParams({
      from,to,
      q:$("#ops-log-q").value.trim(),
      discordId:$("#ops-log-discord-id").value.trim(),
      eventType:$("#ops-log-event-type").value.trim()
    });
    window.location.assign("/api/ops/logs/export?"+params.toString());
  });
  $("#sessions-refresh")?.addEventListener("click", async () => { try { await loadOpsSessions(); } catch(error) { alert(translateUiText(error.message)); } });
  $("#guild-analytics-refresh")?.addEventListener("click", async () => {
    const button = $("#guild-analytics-refresh");
    button.disabled = true;
    try { await loadGuildAnalytics({ force: true }); }
    catch (error) { $("#guild-analytics-content").textContent = "載入失敗：" + (error.message || "請稍後重試"); }
    finally { button.disabled = false; }
  });
  $("#active-sessions-list")?.addEventListener("click", async event => {
    const button=event.target.closest("button[data-revoke-sessions]");
    if(!button) return;
    const targetId=button.dataset.revokeSessions;
    if(!confirm(translateUiText("確定撤銷此工作人員的所有登入工作階段？對方需要重新登入。"))) return;
    button.disabled=true;
    try {
      const result=await api("/api/ops/sessions/"+targetId+"/revoke",{
        method:"POST",body:"{}"
      });
      alert(translateUiText("已撤銷 "+result.revoked+" 個登入工作階段。"));
      await loadOpsSessions();
    } catch(error) {
      alert(translateUiText(error.message));
      button.disabled=false;
    }
  });
  $("#ops-logs-panel")?.addEventListener("click", async event => {
    const previous=event.target.closest("[data-log-prev]");
    const next=event.target.closest("[data-log-next]");
    const key=previous?.dataset.logPrev||next?.dataset.logNext;
    if(!key||!(key in opsLogsPages)) return;
    if(previous) opsLogsPages[key]=Math.max(1,opsLogsPages[key]-1);
    else opsLogsPages[key]++;
    try { await loadOpsLogs(); } catch(error) { alert(translateUiText(error.message)); }
  });
  $("#staff-list")?.addEventListener("click", async event => {
    const toggle = event.target.closest("button[data-presence-staff]");
    if (!toggle || toggle.disabled) return;
    const targetId = toggle.dataset.presenceStaff;
    const staff = staffCache.find(item => item.discordId === targetId);
    if (!staff) return;
    const previous = !!staff.presenceHidden;
    const next = !previous;
    toggle.disabled = true;
    toggle.textContent = "更新中…";
    toggle.setAttribute("aria-busy", "true");
    try {
      const result = await api("/api/staff/" + targetId + "/presence", {
        method: "PATCH", body: JSON.stringify({ hidden: next })
      });
      staff.presenceHidden = result.hidden;
      if (targetId !== currentStaff.discordId) staff.presenceStatus = result.hidden ? null : result.presenceStatus;
      renderStaffRoster();
    } catch (error) {
      alert(translateUiText(error.message || "隱身設定更新失敗，請重試"));
      renderStaffRoster();
    }
  });
  $("#staff-sync-button")?.addEventListener("click", async () => {
    const button = $("#staff-sync-button");
    button.disabled = true;
    try {
      let result;
      let pages = 0;
      do {
        result = await api("/api/staff/sync", { method: "POST", body: "{}" });
        pages++;
        $("#staff-sync-info").textContent = result.sync.status === "completed"
          ? `名冊完整同步完成（${result.sync.membersProcessed} 位 Discord 成員）`
          : `同步進行中：已處理 ${result.sync.membersProcessed} 位 Discord 成員`;
        if (result.sync.status === "running" && pages < 10) await new Promise(resolve => setTimeout(resolve, 180));
      } while (result.sync.status === "running" && pages < 10);
      // 同步期間只更新進度文字；完成或中斷後才重新載入一次名冊，避免每頁重複執行完整 D1 彙總及 Discord 角色資料請求。
      await loadStaff();
      if (result?.sync?.status === "running") alert(translateUiText("已處理 10 頁，剩餘部分會由定時同步繼續完成。"));
    } catch (error) {
      alert(translateUiText(error.message));
      try { await loadStaff(); } catch (refreshError) { console.error("名冊刷新失敗：", refreshError); }
    }
    finally { button.disabled = false; }
  });

  $("#save-contribution")?.addEventListener("click", async () => {
    const message = $("#form-message");
    message.textContent = "保存中…";

    try {
      const points = Number($("#contrib-points").value);
      if (!Number.isInteger(points) || points === 0 || points < -100 || points > 100) {
        throw new Error("分數必須是 -100 至 100 的非零整數");
      }

      const selectedCategory = $("#contrib-category").value === "其他" ? $("#contrib-category-other").value.trim() : $("#contrib-category").value;
      if (!selectedCategory) throw new Error("請選擇類別；選擇「其他」時請填寫類別名稱。");

      await api("/api/contributions", {
        method: "POST",
        body: JSON.stringify({
          staffDiscordId: $("#contrib-person").value,
          category: selectedCategory,
          description: $("#contrib-description").value,
          points
        })
      });

      $("#contrib-category").value = "";
      $("#contrib-category-other").value = "";
      $("#contrib-category-other-wrap").hidden = true;
      $("#contrib-description").value = "";
      message.textContent = "已保存";
      await loadContributions();
      await loadStaff();
    } catch (error) {
      message.textContent = error.message;
    }
  });

  $("#edit-contrib-category")?.addEventListener("change", () => {
    const other = $("#edit-contrib-category").value === "其他";
    $("#edit-contrib-category-other-wrap").hidden = !other;
    if (!other) $("#edit-contrib-category-other").value = "";
  });
  $("#cancel-contribution-edit")?.addEventListener("click", () => $("#contribution-edit-dialog").close());
  $("#contribution-edit-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const id = editingContributionId;
    const status = $("#edit-contribution-status");
    const category = $("#edit-contrib-category").value === "其他" ? $("#edit-contrib-category-other").value.trim() : $("#edit-contrib-category").value;
    const description = $("#edit-contrib-description").value.trim();
    const points = Number($("#edit-contrib-points").value);
    if (!id) return;
    if (!category || !description || !Number.isInteger(points) || points === 0 || points < -100 || points > 100) { status.textContent = "請檢查類別、內容及分數（-100 至 100 的非零整數）。"; return; }
    const button = $("#save-contribution-edit"); button.disabled = true; status.textContent = "保存中…";
    try {
      const record = contributionRecords.find(item => String(item.id) === String(id));
      if (!record) throw new Error("找不到這筆紀錄，請重新整理。");
      await api("/api/contributions/" + id, {method:"PATCH",body:JSON.stringify({staffDiscordId:record.staff_discord_id,category,description,points})});
      $("#contribution-edit-dialog").close(); editingContributionId = null;
      contributionDetailCache.delete(String(id));
      await loadContributions(); await loadStaff();
    } catch(error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  $("#contribution-list")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-contrib-action]");
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.contribAction;
    const record = contributionRecords.find(item => String(item.id) === String(id));
    if (!record) return;
    try {
      if (action === "details") {
        const target = document.getElementById("contribution-detail-" + id);
        if (!target) return;
        if (!target.hidden) { target.hidden = true; return; }
        target.hidden = false;
        target.textContent = "正在載入審核及修改歷史……";
        const key = String(id);
        try {
          let detail = contributionDetailCache.get(key);
          if (!detail || Date.now() - detail.savedAt > contributionDetailCacheTtlMs) {
            const data = await api(`/api/contributions/${encodeURIComponent(key)}`);
            detail = { data, savedAt: Date.now() };
            contributionDetailCache.set(key, detail);
          }
          const reviews = detail.data.reviews || [];
          const history = detail.data.history || [];
          const reviewHtml = reviews.map(review => `
            <div class="review-entry">
              <b>${review.decision === "agree" ? "同意" : "提出異議"}</b>
              <p>${review.reason ? '<span data-locale-protect class="review-free-text">'+escapeHtml(review.reason)+'</span>' : (review.decision === "agree" ? "沒有附加理由" : "未提供理由")}</p>
              <small>審核者：<span data-locale-protect>${escapeHtml(review.reviewer_nickname || review.reviewer_global_name || review.reviewer_username || review.reviewer_discord_id)}</span> ${roleBadgeMarkup(review.reviewerRoleIds, review.reviewer_role_title)} · ${formatLogTime(review.created_at).replaceAll(" • ", " · ")}</small>
            </div>`).join("");
          const historyHtml = history.map(item => `
            <div class="review-entry"><b>修改紀錄</b>
              <p>由 <span data-locale-protect>${escapeHtml(item.actor_nickname || item.actor_global_name || item.actor_username || item.actor_discord_id)}</span> 修改</p>
              <small>${formatLogTime(item.created_at)}</small>
              <pre>${escapeHtml(item.old_value)}\n→ ${escapeHtml(item.new_value)}</pre>
            </div>`).join("");
          target.innerHTML = reviewHtml || historyHtml
            ? reviewHtml + historyHtml
            : '<p class="muted tiny">尚未有審核或修改歷史</p>';
        } catch (error) {
          target.textContent = error.message || "載入歷史失敗，請重試。";
        }
        return;
      }
      if (action === "edit") {
        editingContributionId = id;
        const predefined = ["開發工作","行政管理","社群管理","活動策劃","活動執行","技術支援","宣傳推廣","培訓工作"];
        const custom = !predefined.includes(record.category);
        const editCategory = $("#edit-contrib-category");
        // Preserve legacy categories on existing records while keeping the new choices clean.
        if (!predefined.includes(record.category) && record.category !== "其他" && ![...editCategory.options].some(option => option.value === record.category)) {
          const legacyOption = document.createElement("option");
          legacyOption.value = record.category;
          legacyOption.textContent = record.category;
          editCategory.insertBefore(legacyOption, editCategory.querySelector('option[value="其他"]'));
        }
        editCategory.value = custom ? "其他" : record.category;
        $("#edit-contrib-category-other-wrap").hidden = !custom;
        $("#edit-contrib-category-other").value = custom ? record.category : "";
        $("#edit-contrib-description").value = record.description || "";
        $("#edit-contrib-points").value = String(record.points);
        $("#edit-contribution-status").textContent = "";
        $("#contribution-edit-dialog").showModal();
        return;
      } else if (action === "agree" || action === "object") {
        const reason = prompt(translateUiText(action === "object" ? "請填寫提出異議的理由：" : "同意理由（可留空）："));
        if (reason === null) return;
        if (action === "object" && !reason.trim()) throw new Error("提出異議必須填寫理由");
        await api(`/api/contributions/${id}/review`, { method: "POST", body: JSON.stringify({ decision: action, reason }) });
      } else if (action === "return") {
        const reason = prompt(translateUiText("請填寫回退原因；回退後此紀錄不再計入貢獻分數："));
        if (!reason || !reason.trim()) return;
        if (!confirm(translateUiText("確定回退這筆貢獻紀錄？"))) return;
        await api(`/api/contributions/${id}/return`, { method: "POST", body: JSON.stringify({ reason }) });
      } else if (action === "delete") {
        if (!confirm(translateUiText("確定永久刪除這筆貢獻紀錄？此操作不能復原。"))) return;
        await api(`/api/contributions/${id}`, { method: "DELETE" });
      }
      contributionDetailCache.delete(String(id));
      await loadContributions();
      await loadStaff();
    } catch (error) { alert(translateUiText(error.message)); }
  });

  $("#submit-suggestion")?.addEventListener("click", async () => {
    const message = $("#suggestion-message");
    message.textContent = "提交中…";

    try {
      await api("/api/suggestions", {
        method: "POST",
        body: JSON.stringify({
          title: $("#suggestion-title").value,
          description: $("#suggestion-description").value
        })
      });

      $("#suggestion-title").value = "";
      $("#suggestion-description").value = "";
      message.textContent = "建議已提交";
      await loadSuggestions(1);
    } catch (error) {
      message.textContent = error.message;
    }
  });

  const applySuggestionFilters = () => loadSuggestions(1).catch(error => alert(translateUiText(error.message)));
  const runSuggestionSearch = () => {
    clearTimeout(recordSearchTimers.suggestions);
    applySuggestionFilters();
  };
  $("#suggestion-filter")?.addEventListener("click", runSuggestionSearch);
  $("#suggestion-search")?.addEventListener("input", () => scheduleRecordSearch("suggestions", applySuggestionFilters));
  $("#suggestion-search")?.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); runSuggestionSearch(); }
  });
  $("#suggestion-status")?.addEventListener("change", runSuggestionSearch);
  $("#suggestion-clear")?.addEventListener("click", () => {
    $("#suggestion-search").value = "";
    $("#suggestion-status").value = "all";
    runSuggestionSearch();
  });
  $("#suggestion-prev")?.addEventListener("click", () => loadSuggestions(Math.max(1, suggestionPage - 1)));
  $("#suggestion-next")?.addEventListener("click", () => loadSuggestions(suggestionPage + 1));

  $("#suggestion-list")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;
    button.disabled = true;

    try {
      if (action === "details") {
        await showSuggestionDetails(id);
      }

      if (action === "delete") {
        if (!confirm(translateUiText("確定刪除這項建議？它會從公開列表隱藏，審批歷史會保留。"))) return;
        await api(`/api/suggestions/${id}`, { method: "DELETE" });
        await loadSuggestions();
      }

      if (action === "review") {
        const decision = $(`#decision-${id}`).value;
        const comment = $(`#comment-${id}`).value;

        if (!confirm(translateUiText("確定提交這項審批決定？"))) return;

        await api(`/api/suggestions/${id}/review`, {
          method: "POST",
          body: JSON.stringify({ decision, comment })
        });

        alert(translateUiText("審批已保存"));
        await loadSuggestions();
      }

      if (action === "revise") {
        const title = $(`#revise-title-${id}`).value;
        const description = $(`#revise-description-${id}`).value;

        if (!confirm(translateUiText("確定修改並重新提交？"))) return;

        await api(`/api/suggestions/${id}/revise`, {
          method: "POST",
          body: JSON.stringify({ title, description })
        });

        alert(translateUiText("已重新提交"));
        await loadSuggestions();
      }
    } catch (error) {
      alert(translateUiText(error.message));
    } finally {
      button.disabled = false;
    }
  });
}

Object.assign(UI_TRANSLATIONS, {
  "匯出 .ics": {"zh-Hans":"导出 .ics","en":"Export .ics"},
  "鍵盤操作：方向鍵移動日期；Home／End 移至本週首／末日；PageUp／PageDown 切換月份，按住 Shift 切換年份。": {"zh-Hans":"键盘操作：方向键移动日期；Home／End 移至本周首／末日；PageUp／PageDown 切换月份，按住 Shift 切换年份。","en":"Keyboard: arrow keys move by day/week; Home/End moves to Monday/Sunday; PageUp/PageDown changes month, or year with Shift."},
  "沒有可匯出的行事曆項目。": {"zh-Hans":"没有可导出的日历项目。","en":"There are no calendar events to export."},
  "已匯出": {"zh-Hans":"已导出","en":"Exported"},
  "個項目": {"zh-Hans":"个项目","en":"events"},
  "略過": {"zh-Hans":"跳过","en":"Skipped"},
  "個無效項目": {"zh-Hans":"个无效项目","en":"invalid events"},
  "正在更新最新紀錄…": {"zh-Hans":"正在更新最新记录…","en":"Refreshing records…"},
  "目前顯示離線快取資料；更新失敗。": {"zh-Hans":"目前显示离线缓存数据；更新失败。","en":"Showing cached records; refresh failed."}
});


boot();


Object.assign(UI_TRANSLATIONS, {
  "平台社群管理": { "zh-Hans": "平台社群管理", "en": "Platform communities" },
  "管理已加入 YeShenStudio 平台的 Discord 社群；此頁只處理平台租戶設定，不會自動改動舊有單一社群資料。": { "zh-Hans": "管理已加入 YeShenStudio 平台的 Discord 社区；此页面只处理平台租户设置，不会自动更改旧有单一社区资料。", "en": "Manage Discord communities enrolled in YeShenStudio. This page handles tenant settings only and does not migrate legacy single-community data." },
  "目前管理的 Discord 社群": { "zh-Hans": "目前管理的 Discord 社区", "en": "Discord community to manage" },
  "載入可管理社群…": { "zh-Hans": "正在加载可管理社区…", "en": "Loading available communities…" },
  "切換社群": { "zh-Hans": "切换社区", "en": "Switch community" },
  "選擇社群後，才會載入該社群的設定。": { "zh-Hans": "选择社区后，才会加载该社区的设置。", "en": "Select a community to load its settings." },
  "從目前選擇的 Discord 社群同步身分組清單。": { "zh-Hans": "从当前选择的 Discord 社区同步身份组列表。", "en": "Synchronize the role list from the selected Discord community." },
  "從 Discord 同步": { "zh-Hans": "从 Discord 同步", "en": "Sync from Discord" },
  "選擇身分組": { "zh-Hans": "选择身份组", "en": "Select a role" },
  "載入身分組…": { "zh-Hans": "正在加载身份组…", "en": "Loading roles…" },
  "保存身分組權限": { "zh-Hans": "保存身份组权限", "en": "Save role permissions" },
  "支援案件模組": { "zh-Hans": "支持工单模块", "en": "Support tickets module" },
  "指定此 Discord 社群用來建立支援案件的分類頻道。": { "zh-Hans": "指定此 Discord 社区用于建立支持工单的分类频道。", "en": "Choose the category channel used to create support tickets in this Discord community." },
  "模組狀態": { "zh-Hans": "模块状态", "en": "Module status" },
  "Discord 分類頻道 ID": { "zh-Hans": "Discord 分类频道 ID", "en": "Discord category channel ID" },
  "開始時間（可留空）": { "zh-Hans": "开始时间（可留空）", "en": "Start time (optional)" },
  "到期時間（可留空）": { "zh-Hans": "到期时间（可留空）", "en": "Expiry time (optional)" },
  "保存時會向 Discord 核實分類頻道確實屬於目前選擇的社群。請先在 Discord 開啟開發者模式，複製分類頻道 ID。": { "zh-Hans": "保存时会向 Discord 核实分类频道确实属于当前选择的社区。请先在 Discord 开启开发者模式，复制分类频道 ID。", "en": "On save, Discord verifies that the category belongs to the selected community. Enable Developer Mode in Discord and copy the category channel ID." },
  "保存支援模組設定": { "zh-Hans": "保存支持模块设置", "en": "Save support module settings" },
  "平台設定審計紀錄": { "zh-Hans": "平台设置审计记录", "en": "Platform configuration audit" },
  "只顯示目前組織及目前社群的管理設定變更。": { "zh-Hans": "只显示当前组织及当前社区的管理设置变更。", "en": "Only configuration changes for the selected organization and community are shown." },
  "更新紀錄": { "zh-Hans": "更新记录", "en": "Refresh history" },
  "載入審計紀錄中…": { "zh-Hans": "正在加载审计记录…", "en": "Loading audit history…" },
  "輸入 Discord Category Channel ID": { "zh-Hans": "输入 Discord 分类频道 ID", "en": "Enter Discord category channel ID" }
});

Object.assign(UI_TRANSLATIONS, { "平台管理": { "zh-Hans": "平台管理", "en": "Platform administration" } });
