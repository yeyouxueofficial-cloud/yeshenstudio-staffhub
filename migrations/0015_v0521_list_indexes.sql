-- v0.4.21：列表、投票統計及名冊彙總索引。
-- 僅新增索引，不修改或刪除正式資料。
CREATE INDEX IF NOT EXISTS idx_contributions_status_staff_points
  ON contributions(status, staff_discord_id, points);
CREATE INDEX IF NOT EXISTS idx_contributions_created_id
  ON contributions(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_suggestions_created_id
  ON suggestions(created_at DESC, id DESC) WHERE is_deleted=0;
CREATE INDEX IF NOT EXISTS idx_polls_created_id
  ON polls(created_at DESC, id DESC) WHERE is_deleted=0;
CREATE INDEX IF NOT EXISTS idx_votes_poll_id
  ON votes(poll_id);
CREATE INDEX IF NOT EXISTS idx_staff_status_rank
  ON staff(status, rank DESC, username COLLATE NOCASE);
