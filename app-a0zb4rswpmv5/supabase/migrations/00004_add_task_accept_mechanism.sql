-- 1. 给 tasks 表添加 accepted_at 字段
ALTER TABLE tasks ADD COLUMN accepted_at TIMESTAMP WITH TIME ZONE;

-- 2. 给 task_status 枚举添加 pending 状态
ALTER TYPE task_status ADD VALUE 'pending' BEFORE 'active';

-- 3. 修改 rewards 表的 RLS 策略，允许所有认证用户添加商品
CREATE POLICY "所有认证用户可以添加商品" ON "public"."rewards" 
FOR INSERT TO "authenticated" 
WITH CHECK (true);

-- 4. 为已存在的 active 任务设置 accepted_at（迁移数据）
UPDATE tasks SET accepted_at = created_at WHERE status = 'active' AND accepted_at IS NULL;