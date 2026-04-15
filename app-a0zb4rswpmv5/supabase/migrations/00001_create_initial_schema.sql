-- 创建用户角色枚举
CREATE TYPE user_role AS ENUM ('user', 'admin');

-- 创建任务难度枚举
CREATE TYPE task_difficulty AS ENUM ('C', 'B', 'A', 'S');

-- 创建任务类型枚举
CREATE TYPE task_type AS ENUM ('limited', 'deadline', 'daily');

-- 创建任务状态枚举
CREATE TYPE task_status AS ENUM ('active', 'completed', 'abandoned', 'expired');

-- 创建用户资料表
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  email TEXT,
  phone TEXT,
  openid TEXT,
  role user_role NOT NULL DEFAULT 'user',
  coins INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建任务表
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  difficulty task_difficulty NOT NULL,
  reward INTEGER NOT NULL,
  task_type task_type NOT NULL,
  status task_status NOT NULL DEFAULT 'active',
  deadline TIMESTAMPTZ,
  duration_seconds INTEGER,
  is_daily BOOLEAN NOT NULL DEFAULT false,
  daily_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建任务记录表
CREATE TABLE task_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  difficulty task_difficulty NOT NULL,
  reward_set INTEGER NOT NULL,
  reward_earned INTEGER NOT NULL,
  task_type task_type NOT NULL,
  is_completed BOOLEAN NOT NULL,
  is_overtime BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  daily_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建奖励表
CREATE TABLE rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  cost INTEGER NOT NULL,
  image_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建奖励兑换记录表
CREATE TABLE reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES rewards(id) ON DELETE CASCADE,
  reward_title TEXT NOT NULL,
  cost INTEGER NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_daily_date ON tasks(daily_date);
CREATE INDEX idx_task_records_user_id ON task_records(user_id);
CREATE INDEX idx_task_records_daily_date ON task_records(daily_date);
CREATE INDEX idx_reward_redemptions_user_id ON reward_redemptions(user_id);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为需要的表添加更新时间触发器
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_rewards_updated_at
  BEFORE UPDATE ON rewards
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- 创建用户同步函数
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  
  INSERT INTO public.profiles (id, email, phone, role, openid, username)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.phone,
    CASE WHEN user_count = 0 THEN 'admin'::public.user_role ELSE 'user'::public.user_role END,
    COALESCE((NEW.raw_user_meta_data->>'openid')::text, NULL),
    COALESCE((NEW.raw_user_meta_data->>'username')::text, NULL)
  );
  RETURN NEW;
END;
$$;

-- 创建用户确认触发器
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL)
  EXECUTE FUNCTION handle_new_user();

-- 创建管理员检查函数
CREATE OR REPLACE FUNCTION is_admin(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role = 'admin'::user_role
  );
$$;

-- 启用RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions ENABLE ROW LEVEL SECURITY;

-- Profiles RLS策略
CREATE POLICY "管理员可以查看所有用户资料" ON profiles
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以查看自己的资料" ON profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "管理员可以更新所有用户资料" ON profiles
  FOR UPDATE TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以更新自己的资料" ON profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (role IS NOT DISTINCT FROM (SELECT role FROM profiles WHERE id = auth.uid()));

-- Tasks RLS策略
CREATE POLICY "用户可以查看自己的任务" ON tasks
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的任务" ON tasks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的任务" ON tasks
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的任务" ON tasks
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Task Records RLS策略
CREATE POLICY "用户可以查看自己的任务记录" ON task_records
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的任务记录" ON task_records
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Rewards RLS策略
CREATE POLICY "所有认证用户可以查看奖励" ON rewards
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "管理员可以管理奖励" ON rewards
  FOR ALL TO authenticated USING (is_admin(auth.uid()));

-- Reward Redemptions RLS策略
CREATE POLICY "用户可以查看自己的兑换记录" ON reward_redemptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的兑换记录" ON reward_redemptions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 插入初始奖励数据
INSERT INTO rewards (title, description, cost, is_available) VALUES
('休息一小时', '完成任务后可以休息一小时，放松身心', 50, true),
('看一集动漫', '奖励自己看一集喜欢的动漫', 80, true),
('吃一顿大餐', '去喜欢的餐厅享受美食', 200, true),
('购买心仪商品', '购买一直想要的小物件', 300, true),
('周末出游', '周末去附近景点游玩一天', 500, true),
('购买游戏', '购买一款心仪的游戏', 400, true),
('看一场电影', '去电影院看一场电影', 150, true),
('买一本书', '购买一本想读的书籍', 100, true);