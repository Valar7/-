/**
 * 数据库API封装
 */

import {supabase} from '@/client/supabase'
import type {
  Task,
  TaskRecord,
  Reward,
  RewardRedemption,
  CreateTaskInput,
  UpdateTaskInput,
  CreateTaskRecordInput,
  Profile,
  TaskDifficulty,
  TaskType
} from './types'

/**
 * 用户相关API
 */
export const profileApi = {
  async getProfile(userId: string) {
    const {data, error} = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) throw error
    return data as Profile | null
  },

  async updateCoins(userId: string, amount: number) {
    const {data, error} = await supabase
      .from('profiles')
      .update({coins: amount})
      .eq('id', userId)
      .select()
      .maybeSingle()
    if (error) throw error
    return data as Profile | null
  },

  async addCoins(userId: string, amount: number) {
    const profile = await this.getProfile(userId)
    if (!profile) throw new Error('用户不存在')
    return this.updateCoins(userId, profile.coins + amount)
  }
}

/**
 * 任务相关API
 */
export const taskApi = {
  _refreshing: false,

  async createTask(userId: string, input: CreateTaskInput) {
    console.log('createTask: 开始创建任务, userId:', userId, 'input:', input)
    
    // 日常任务使用模板机制，重复任务（weekly）直接创建常驻实例
    const isDaily = input.task_type === 'daily'
    const isWeekly = input.task_type === 'weekly'
    
    // 如果没有指定 is_template，对于日常任务默认为 true，重复任务为 false
    const isTemplate = input.is_template ?? isDaily
    
    // 限时任务默认状态为 pending，其他类型为 active
    const status = input.task_type === 'limited' ? 'pending' : 'active'
    
    // 清理 input，确保只发送数据库存在的字段
    const cleanInput: any = {
      title: input.title,
      difficulty: input.difficulty,
      reward: input.reward,
      task_type: input.task_type,
      status: isTemplate ? 'active' : status,
      is_template: isTemplate,
      is_daily: input.is_daily || isDaily || isWeekly,
      daily_date: input.daily_date,
      deadline: input.deadline,
      duration_seconds: input.duration_seconds
    }

    try {
      const {data: task, error} = await supabase
        .from('tasks')
        .insert({
          user_id: userId,
          ...cleanInput
        })
        .select()
        .maybeSingle()
        
      if (error) {
        console.error('createTask 数据库报错:', error)
        throw error
      }

      console.log('createTask: 第一个 insert 成功, taskId:', task?.id)

      // 如果是创建日常任务模板，则顺便创建一个今天的实例
      if (isTemplate && isDaily) {
        const now = new Date()
        const todayStr = this.getLocalDateStr(now)
        
        console.log('createTask: 正在创建日常模板的今日实例, todayStr:', todayStr)
        // 生成当前实例
        await supabase.from('tasks').insert({
          user_id: userId,
          title: input.title,
          difficulty: input.difficulty,
          reward: input.reward,
          task_type: input.task_type,
          status: 'active',
          is_daily: true,
          daily_date: todayStr,
          is_template: false
        })
        console.log('createTask: 今日实例创建完成')
      }
      
      return task as Task
    } catch (err: any) {
      console.error('createTask 核心异常:', err)
      throw new Error(`创建任务失败: ${err.message || '未知错误'}`)
    }
  },
  async acceptTask(taskId: string) {
    const {data, error} = await supabase
      .from('tasks')
      .update({
        status: 'active',
        accepted_at: new Date().toISOString()
      })
      .eq('id', taskId)
      .select()
      .maybeSingle()
    if (error) throw error
    return data as Task | null
  },


  getStartOfWeek(date: Date): string {
    const day = date.getDay()
    const diff = date.getDate() - day + (day === 0 ? -6 : 1) // 调整到周一
    const monday = new Date(date.setDate(diff))
    return monday.toISOString().split('T')[0]
  },

  async getActiveTasks(userId: string) {
    console.log('getActiveTasks: 开始获取, userId:', userId)
    
    try {
      // 1. 获取该用户的所有任务（不包括模板，因为我们要显示的是实例）
      // 如果要支持日常任务，必须查出所有实例
      const {data, error} = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('is_template', false)
        .order('created_at', {ascending: false})
      
      if (error) {
        console.error('getActiveTasks 数据库报错:', error)
        throw error
      }
      
      const tasks = data || []
      const now = new Date()
      // 生成本地日期 YYYY-MM-DD
      const todayStr = this.getLocalDateStr(now)
      
      console.log('getActiveTasks: 数据库返回总数:', tasks.length, '今日日期:', todayStr)

      // 2. 核心过滤逻辑：
      // - 日常任务(daily)：仅显示今天的实例，无论何种状态（因为已完成/已放弃也要显示）
      // - 其他任务(limited, deadline, weekly)：显示状态为 pending 或 active 的
      const filtered = tasks.filter(task => {
        if (task.task_type === 'daily') {
          return task.daily_date === todayStr
        }
        return task.status === 'pending' || task.status === 'active'
      })
      
      console.log('getActiveTasks: 过滤后数量:', filtered.length)
      return filtered as Task[]
    } catch (err: any) {
      console.error('getActiveTasks 核心异常:', err)
      throw new Error(`获取任务失败: ${err.message || '未知错误'}`)
    }
  },

  getLocalDateStr(date: Date): string {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  async refreshCyclicTasks(userId: string) {
    if (this._refreshing) {
      console.log('refreshCyclicTasks: 正在刷新中，忽略此次调用')
      return
    }
    
    this._refreshing = true
    try {
      const now = new Date()
      const todayStr = this.getLocalDateStr(now)
      const past14 = new Date()
      past14.setDate(now.getDate() - 14)
      const past14Str = this.getLocalDateStr(past14)
      
      console.log('refreshCyclicTasks: 开始全量刷新, 今日:', todayStr, '回溯至:', past14Str)

      // 1. 获取日常任务模板
      const {data: templates, error: templateError} = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('is_template', true)
        .eq('task_type', 'daily')

      if (templateError) throw templateError
      if (!templates || templates.length === 0) return

      // 2. 获取过去 14 天的所有任务实例和已存记录，用于对比补全
      const [{data: existingTasks}, {data: existingRecords}] = await Promise.all([
        supabase.from('tasks').select('id, title, daily_date, status').eq('user_id', userId).eq('task_type', 'daily').eq('is_template', false).gte('daily_date', past14Str),
        supabase.from('task_records').select('id, title, daily_date').eq('user_id', userId).eq('task_type', 'daily').gte('daily_date', past14Str)
      ])

      const tasksMap = (existingTasks || []).reduce((acc: any, t: any) => {
        const key = `${t.daily_date}_${t.title}`
        acc[key] = t
        return acc
      }, {})

      const recordsMap = (existingRecords || []).reduce((acc: any, r: any) => {
        const key = `${r.daily_date}_${r.title}`
        acc[key] = true
        return acc
      }, {})

      // 3. 逐日回溯补全
      for (let i = 14; i >= 0; i--) {
        const checkDate = new Date()
        checkDate.setDate(now.getDate() - i)
        const checkDateStr = this.getLocalDateStr(checkDate)
        const isPastDate = checkDateStr < todayStr

        for (const template of templates) {
          // 仅补全模板创建后的任务
          if (new Date(template.created_at) > new Date(checkDate.getTime() + 86400000)) continue

          const key = `${checkDateStr}_${template.title}`
          const existingTask = tasksMap[key]
          const hasRecord = recordsMap[key]

          // 场景 A: 该日期该模板完全没有记录 -> 补全
          if (!existingTask && !hasRecord) {
            console.log(`refreshCyclicTasks: 补全任务 ${template.title} 于 ${checkDateStr}`)
            const {data: newTask, error: insertError} = await supabase.from('tasks').insert({
              user_id: userId,
              title: template.title,
              difficulty: template.difficulty,
              reward: template.reward,
              task_type: 'daily',
              status: isPastDate ? 'abandoned' : 'active',
              is_daily: true,
              daily_date: checkDateStr,
              is_template: false
            }).select().maybeSingle()

            if (!insertError && isPastDate && newTask) {
              await taskRecordApi.createRecord(userId, {
                task_id: newTask.id,
                title: template.title,
                difficulty: template.difficulty,
                reward_set: template.reward,
                reward_earned: 0,
                task_type: 'daily',
                is_completed: false,
                is_overtime: true,
                daily_date: checkDateStr
              })
            }
          } 
          // 场景 B: 有任务实例但已过期且仍处于活跃状态 -> 自动结算
          else if (existingTask && isPastDate && (existingTask.status === 'active' || existingTask.status === 'pending')) {
            console.log(`refreshCyclicTasks: 自动结算任务 ${existingTask.title} 于 ${checkDateStr}`)
            await this.abandonTask(existingTask.id, userId, true)
          }
        }
      }
    } catch (e) {
      console.error('refreshCyclicTasks 核心异常:', e)
    } finally {
      this._refreshing = false
    }
  },

  async getTaskById(taskId: string) {
    const {data, error} = await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle()
    if (error) throw error
    return data as Task | null
  },

  async updateTask(taskId: string, input: UpdateTaskInput) {
    const {data, error} = await supabase
      .from('tasks')
      .update(input)
      .eq('id', taskId)
      .select()
      .maybeSingle()
    if (error) throw error
    return data as Task | null
  },

  async deleteTask(taskId: string) {
    const task = await this.getTaskById(taskId)
    
    // 如果是循环任务的实例，我们需要同时删除关联的模板，防止再次生成
    if (task && !task.is_template && task.task_type === 'daily') {
      await supabase
        .from('tasks')
        .delete()
        .eq('user_id', task.user_id)
        .eq('title', task.title)
        .eq('task_type', task.task_type)
        .eq('is_template', true)
    }

    const {error} = await supabase.from('tasks').delete().eq('id', taskId)
    if (error) throw error
  },

  async completeTask(taskId: string, userId: string, isOvertime: boolean) {
    const task = await this.getTaskById(taskId)
    if (!task) throw new Error('任务不存在')

    let rewardEarned = task.reward
    let actualDuration: number | null = null

    // 计算实际用时（仅限时任务）
    if (task.task_type === 'limited' && task.duration_seconds && task.accepted_at) {
      actualDuration = Math.floor((Date.now() - new Date(task.accepted_at).getTime()) / 1000)
    }

    // 超时完成：奖励减少 30%（重复任务不存在超时概念）
    if (isOvertime && task.task_type !== 'weekly') {
      rewardEarned = Math.floor(task.reward * 0.7)
    }

    // 重复任务（weekly）完成后不改变状态，保持 active 以便重复完成
    if (task.task_type !== 'weekly') {
      await this.updateTask(taskId, {status: 'completed'})
    }

    await taskRecordApi.createRecord(userId, {
      task_id: taskId,
      title: task.title,
      difficulty: task.difficulty,
      reward_set: task.reward,
      reward_earned: rewardEarned,
      task_type: task.task_type,
      is_completed: true,
      is_overtime: isOvertime,
      actual_duration_seconds: actualDuration || undefined,
      daily_date: task.daily_date || undefined
    })

    await profileApi.addCoins(userId, rewardEarned)

    return rewardEarned
  },

  async abandonTask(taskId: string, userId: string, isOvertime: boolean) {
    const task = await this.getTaskById(taskId)
    if (!task) throw new Error('任务不存在')

    const penalty = isOvertime ? Math.floor(task.reward * 0.3) : 0

    await this.updateTask(taskId, {status: 'abandoned'})

    await taskRecordApi.createRecord(userId, {
      task_id: taskId,
      title: task.title,
      difficulty: task.difficulty,
      reward_set: task.reward,
      reward_earned: -penalty,
      task_type: task.task_type,
      is_completed: false,
      is_overtime: isOvertime,
      daily_date: task.daily_date || undefined
    })

    if (penalty > 0) {
      await profileApi.addCoins(userId, -penalty)
    }

    return penalty
  },

  async getDailyTasks(userId: string, date: string) {
    const {data, error} = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .eq('is_daily', true)
      .eq('daily_date', date)
      .order('created_at', {ascending: false})
    if (error) throw error
    return Array.isArray(data) ? (data as Task[]) : []
  }
}

/**
 * 任务记录相关API
 */
export const taskRecordApi = {
  async createRecord(userId: string, input: CreateTaskRecordInput) {
    const {data, error} = await supabase
      .from('task_records')
      .insert({
        user_id: userId,
        ...input
      })
      .select()
      .maybeSingle()
    if (error) throw error
    return data as TaskRecord
  },

  async getRecords(userId: string, limit = 100) {
    const {data, error} = await supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .order('completed_at', {ascending: false})
      .limit(limit)
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getRecordsByType(userId: string, isCompleted: boolean, limit = 100) {
    const {data, error} = await supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .eq('is_completed', isCompleted)
      .order('completed_at', {ascending: false})
      .limit(limit)
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getRecordsByDifficulty(userId: string, difficulty: TaskDifficulty, limit = 100) {
    const {data, error} = await supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .eq('difficulty', difficulty)
      .order('completed_at', {ascending: false})
      .limit(limit)
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getDailyRecords(userId: string, limit = 100) {
    const {data, error} = await supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .eq('task_type', 'daily')
      .order('completed_at', {ascending: false})
      .limit(limit)
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getDailyRecordsByDate(userId: string, date: string) {
    const {data, error} = await supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .eq('task_type', 'daily')
      .eq('daily_date', date)
      .order('completed_at', {ascending: false})
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getNonDailyRecords(userId: string, isCompleted: boolean, difficulty?: TaskDifficulty) {
    let query = supabase
      .from('task_records')
      .select('*')
      .eq('user_id', userId)
      .neq('task_type', 'daily')
      .eq('is_completed', isCompleted)

    if (difficulty) {
      query = query.eq('difficulty', difficulty)
    }

    const {data, error} = await query.order('completed_at', {ascending: false}).limit(100)
    if (error) throw error
    return Array.isArray(data) ? (data as TaskRecord[]) : []
  },

  async getDailyTasksStatsByMonth(userId: string, year: number, month: number) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`
    const endDate = new Date(year, month, 0)
    const endDateStr = `${year}-${String(month).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`

    const {data, error} = await supabase
      .from('task_records')
      .select('daily_date, is_completed')
      .eq('user_id', userId)
      .eq('task_type', 'daily')
      .gte('daily_date', startDate)
      .lte('daily_date', endDateStr)

    if (error) throw error

    const stats: Record<string, {total: number; completed: number}> = {}
    if (Array.isArray(data)) {
      data.forEach((record: any) => {
        const date = record.daily_date
        if (!stats[date]) {
          stats[date] = {total: 0, completed: 0}
        }
        stats[date].total++
        if (record.is_completed) {
          stats[date].completed++
        }
      })
    }

    return stats
  },

  async deleteRecord(recordId: string) {
    const {error} = await supabase.from('task_records').delete().eq('id', recordId)
    if (error) throw error
  }
}

/**
 * 奖励相关API
 */
export const rewardApi = {
  async getRewards(userId: string) {
    const {data, error} = await supabase
      .from('rewards')
      .select('*')
      .eq('is_available', true)
      .or(`user_id.eq.${userId},user_id.is.null`)
      .order('cost', {ascending: true})
    if (error) throw error
    return Array.isArray(data) ? (data as Reward[]) : []
  },

  async getRewardById(rewardId: string) {
    const {data, error} = await supabase.from('rewards').select('*').eq('id', rewardId).maybeSingle()
    if (error) throw error
    return data as Reward | null
  },

  async createReward(userId: string, input: {title: string; description?: string; cost: number; icon?: string}) {
    const {data, error} = await supabase
      .from('rewards')
      .insert({
        user_id: userId,
        title: input.title,
        description: input.description || null,
        cost: input.cost,
        icon: input.icon || '🎁',
        is_available: true
      })
      .select()
      .maybeSingle()
    if (error) throw error
    return data as Reward
  },

  async updateReward(rewardId: string, input: {title?: string; description?: string; cost?: number; icon?: string}) {
    const updateData: any = {}
    if (input.title !== undefined) updateData.title = input.title
    if (input.description !== undefined) updateData.description = input.description
    if (input.cost !== undefined) updateData.cost = input.cost
    if (input.icon !== undefined) updateData.icon = input.icon

    const {data, error} = await supabase
      .from('rewards')
      .update(updateData)
      .eq('id', rewardId)
      .select()
      .maybeSingle()
    if (error) throw error
    return data as Reward
  },

  async deleteReward(rewardId: string) {
    const {error} = await supabase.from('rewards').update({is_available: false}).eq('id', rewardId)
    if (error) throw error
  },

  async redeemReward(userId: string, rewardId: string) {
    const reward = await this.getRewardById(rewardId)
    if (!reward) throw new Error('奖励不存在')

    const profile = await profileApi.getProfile(userId)
    if (!profile) throw new Error('用户不存在')

    if (profile.coins < reward.cost) {
      throw new Error('金币不足')
    }

    await profileApi.addCoins(userId, -reward.cost)

    const {data, error} = await supabase
      .from('reward_redemptions')
      .insert({
        user_id: userId,
        reward_id: rewardId,
        reward_title: reward.title,
        cost: reward.cost,
        icon: reward.icon
      })
      .select()
      .maybeSingle()
    if (error) throw error
    return data as RewardRedemption
  },

  async getRedemptions(userId: string, limit = 50) {
    const {data, error} = await supabase
      .from('reward_redemptions')
      .select('*')
      .eq('user_id', userId)
      .order('redeemed_at', {ascending: false})
      .limit(limit)
    if (error) throw error
    return Array.isArray(data) ? (data as RewardRedemption[]) : []
  }
}
