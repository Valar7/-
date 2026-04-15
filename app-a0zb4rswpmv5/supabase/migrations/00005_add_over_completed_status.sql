-- 1. 给 task_records 表添加 actual_duration_seconds 字段（记录实际用时）
ALTER TABLE task_records ADD COLUMN actual_duration_seconds INTEGER;

-- 2. 给 task_records 表添加 is_over_completed 字段（标记是否超额完成）
ALTER TABLE task_records ADD COLUMN is_over_completed BOOLEAN DEFAULT false;