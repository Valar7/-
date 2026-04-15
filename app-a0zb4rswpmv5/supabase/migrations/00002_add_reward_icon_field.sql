-- 为rewards表添加icon字段
ALTER TABLE rewards ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT '🎁';