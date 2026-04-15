-- 为 rewards 表添加 user_id 字段
ALTER TABLE public.rewards ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 启用 RLS
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;

-- 创建策略
CREATE POLICY "Users can view their own rewards" ON public.rewards
  FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can insert their own rewards" ON public.rewards
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own rewards" ON public.rewards
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own rewards" ON public.rewards
  FOR DELETE USING (auth.uid() = user_id);

-- 更新现有数据（如果有的话，分配给第一个用户或者保持 NULL）
-- 考虑到这可能是一个测试环境，我们直接把没有 user_id 的设为可用，
-- 或者如果用户重置，我们希望清除它们。
