-- v0.5.20：優化貢獻及審核歷史查詢索引。
-- 僅新增索引，不修改或刪除任何正式資料。
CREATE INDEX IF NOT EXISTS idx_contributions_status_created_id
  ON contributions(status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_contributions_staff_status
  ON contributions(staff_discord_id, status);
CREATE INDEX IF NOT EXISTS idx_contribution_reviews_contribution_created
  ON contribution_reviews(contribution_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_contribution_history_contribution_created
  ON contribution_history(contribution_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_suggestion_reviews_suggestion_created
  ON suggestion_reviews(suggestion_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_suggestions_status_created
  ON suggestions(status, created_at DESC, id DESC) WHERE is_deleted=0;
