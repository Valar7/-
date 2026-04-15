-- 为 tasks 表添加 is_template 字段
ALTER TABLE tasks ADD COLUMN is_template BOOLEAN DEFAULT false;

-- 更新现有的日常/周常任务，如果没有设置具体日期，则视为模板（启发式更新）
UPDATE tasks SET is_template = true WHERE (task_type = 'daily' OR task_type = 'weekly') AND daily_date IS NULL;

-- 允许用户根据模板查询和创建任务
-- (假设现有的 RLS 已经处理了 user_id)
