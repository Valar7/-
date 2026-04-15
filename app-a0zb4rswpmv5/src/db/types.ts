/**
 * 数据库类型定义
 */

export type UserRole = 'user' | 'admin'

export type TaskDifficulty = 'C' | 'B' | 'A' | 'S'

export type TaskType = 'limited' | 'deadline' | 'daily' | 'weekly'

export type TaskStatus = 'pending' | 'active' | 'completed' | 'abandoned' | 'expired'

export interface Profile {
  id: string
  username: string | null
  email: string | null
  phone: string | null
  openid: string | null
  role: UserRole
  coins: number
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  user_id: string
  title: string
  difficulty: TaskDifficulty
  reward: number
  task_type: TaskType
  status: TaskStatus
  deadline: string | null
  duration_seconds: number | null
  is_daily: boolean
  daily_date: string | null
  accepted_at: string | null
  is_template: boolean
  created_at: string
  updated_at: string
}

export interface CreateTaskInput {
  title: string
  difficulty: TaskDifficulty
  reward: number
  task_type: TaskType
  deadline?: string
  duration_seconds?: number
  is_daily?: boolean
  daily_date?: string
  is_template?: boolean
}

export interface UpdateTaskInput {
  title?: string
  difficulty?: TaskDifficulty
  reward?: number
  status?: TaskStatus
  deadline?: string
  duration_seconds?: number
  is_template?: boolean
}

export interface TaskRecord {
  id: string
  user_id: string
  task_id: string | null
  title: string
  difficulty: TaskDifficulty
  reward_set: number
  reward_earned: number
  task_type: TaskType
  is_completed: boolean
  is_overtime: boolean
  actual_duration_seconds: number | null
  completed_at: string
  daily_date: string | null
  created_at: string
}

export interface Reward {
  id: string
  user_id: string | null
  title: string
  description: string | null
  cost: number
  image_url: string | null
  icon: string | null
  is_available: boolean
  created_at: string
  updated_at: string
}

export interface RewardRedemption {
  id: string
  user_id: string
  reward_id: string
  reward_title: string
  cost: number
  icon: string | null
  redeemed_at: string
}

export interface CreateTaskInput {
  title: string
  difficulty: TaskDifficulty
  reward: number
  task_type: TaskType
  deadline?: string
  duration_seconds?: number
  is_daily?: boolean
  daily_date?: string
}

export interface UpdateTaskInput {
  title?: string
  difficulty?: TaskDifficulty
  reward?: number
  status?: TaskStatus
  deadline?: string
  duration_seconds?: number
}

export interface CreateTaskRecordInput {
  task_id?: string
  title: string
  difficulty: TaskDifficulty
  reward_set: number
  reward_earned: number
  task_type: TaskType
  is_completed: boolean
  is_overtime: boolean
  actual_duration_seconds?: number
  daily_date?: string
}

export interface DailyTaskCompletion {
  date: string
  total: number
  completed: number
  status: 'all_completed' | 'partial' | 'none'
}
