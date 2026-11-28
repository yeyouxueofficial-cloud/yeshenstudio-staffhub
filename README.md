## v0.5.99：私隱頁資產快取一致性修正
- 將 `privacy.css` 納入 Worker 的版本化靜態資產快取政策；版本吻合時使用一年 immutable 快取，版本不符時要求重新驗證。
- 補上回歸測試，確保私隱頁樣式表不會遺漏版本化快取控制。
- 不修改 D1 schema、正式資料、OAuth、Session 或權限設定。

[object Object]