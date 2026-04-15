-- 为 reward_redemptions 表添加 icon 字段
ALTER TABLE reward_redemptions ADD COLUMN IF NOT EXISTS icon TEXT;