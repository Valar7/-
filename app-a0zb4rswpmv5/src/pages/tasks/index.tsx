import {View, Text, ScrollView, Button} from '@tarojs/components'
import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro, {useDidShow} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useTheme} from '@/contexts/ThemeContext'
import {taskApi, taskRecordApi} from '@/db/api'
import type {Task, TaskType} from '@/db/types'
import {withRouteGuard} from '@/components/RouteGuard'

function Tasks() {
  const {user, profile, refreshProfile} = useAuth()
  const {toggleTheme} = useTheme()
  const [tasks, setTasks] = useState<Task[]>([])
  const [taskStats, setTaskStats] = useState<Record<string, {count: number, earned: number}>>({})
  const [loading, setLoading] = useState(true)
  const [filterType, setFilterType] = useState<TaskType>('limited')

  const handleHelp = () => {
    Taro.navigateTo({url: '/pages/help/index'})
  }

  const handleThemeToggle = () => {
    toggleTheme()
  }

  const loadTasks = useCallback(async () => {
    if (!user) {
      console.log('loadTasks: user 尚未就绪')
      return
    }
    
    console.log('loadTasks: 开始执行, userId:', user.id)
    try {
      setLoading(true)
      
      // 1. 尝试刷新循环任务逻辑（此步骤失败不应阻塞任务显示）
      try {
        console.log('loadTasks: 正在刷新循环任务...')
        await taskApi.refreshCyclicTasks(user.id)
        console.log('loadTasks: 循环任务刷新成功')
      } catch (e) {
        console.error('loadTasks: 循环任务刷新遇到非致命错误:', e)
        // 继续执行
      }
      
      // 2. 获取活跃任务列表（这是核心步骤）
      console.log('loadTasks: 正在获取活跃任务列表...')
      const data = await taskApi.getActiveTasks(user.id)
      console.log('loadTasks: 获取任务列表成功, 数量:', data.length)
      setTasks(data)

      // 3. 获取重复任务统计数据（此步骤失败不应阻塞主列表显示）
      try {
        console.log('loadTasks: 正在获取任务统计记录...')
        const records = await taskRecordApi.getRecords(user.id, 1000)
        console.log('loadTasks: 获取记录成功, 数量:', records.length)
        const stats: Record<string, {count: number, earned: number}> = {}
        records.filter(r => r.task_type === 'weekly').forEach(r => {
          const key = `${r.title}-${r.difficulty}`
          if (!stats[key]) {
            stats[key] = {count: 0, earned: 0}
          }
          if (r.is_completed) {
            stats[key].count++
            stats[key].earned += r.reward_earned
          }
        })
        setTaskStats(stats)
        console.log('loadTasks: 统计计算完成')
      } catch (e) {
        console.error('loadTasks: 获取统计记录失败:', e)
        // 此错误不抛出，继续显示页面
      }
    } catch (error: any) {
      console.error('loadTasks 核心流程失败:', error)
      Taro.showModal({
        title: '刷新任务失败',
        content: `具体原因: ${error?.message || error?.details || JSON.stringify(error)}`,
        showCancel: false
      })
    } finally {
      setLoading(false)
      console.log('loadTasks: 执行结束')
    }
  }, [user])

  useEffect(() => {
    if (user) {
      loadTasks()
    }
  }, [user, loadTasks])

  useDidShow(() => {
    if (user) {
      loadTasks()
      refreshProfile()
    }
  })

  const handleCreateTask = () => {
    Taro.navigateTo({url: '/pages/create-task/index'})
  }

  const handleAcceptTask = async (task: Task) => {
    if (!user) return

    Taro.showModal({
      title: '接取任务',
      content: `确认接取任务"${task.title}"吗？\n接取后将开始倒计时`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await taskApi.acceptTask(task.id)
            Taro.showToast({title: '任务已接取', icon: 'success'})
            await loadTasks()
          } catch (error) {
            Taro.showToast({title: '接取失败', icon: 'none'})
          }
        }
      }
    })
  }

  const handleTaskAction = async (task: Task) => {
    // 如果任务已完成或已放弃，且不是重复任务，则不允许操作
    if (task.task_type === 'daily' && (task.status === 'completed' || task.status === 'abandoned')) {
      Taro.showToast({title: '任务已结束', icon: 'none'})
      return
    }

    // 如果任务状态是 pending，显示接取选项
    if (task.status === 'pending') {
      Taro.showActionSheet({
        itemList: ['接取任务', '修改任务', '撤回任务'],
        success: async (res) => {
          if (res.tapIndex === 0) {
            await handleAcceptTask(task)
          } else if (res.tapIndex === 1) {
            handleEditTask(task)
          } else if (res.tapIndex === 2) {
            await handleDeleteTask(task)
          }
        }
      })
      return
    }

    // 如果任务状态是 active，显示完成/超时完成/放弃/修改选项
    const isOvertime = checkIsOvertime(task)
    const isWeekly = task.task_type === 'weekly'

    let itemList: string[] = []
    if (isWeekly) {
      itemList = ['完成任务', '修改任务', '撤回任务']
    } else if (task.task_type === 'daily') {
      itemList = ['完成任务', '放弃任务', '修改任务', '撤回任务']
    } else if (isOvertime) {
      itemList = ['完成任务', '超时完成', '放弃任务', '修改任务', '撤回任务']
    } else {
      itemList = ['完成任务', '放弃任务', '修改任务', '撤回任务']
    }

    Taro.showActionSheet({
      itemList,
      success: async (res) => {
        const action = itemList[res.tapIndex]
        if (action === '完成任务') {
          await handleCompleteTask(task, false)
        } else if (action === '超时完成') {
          await handleCompleteTask(task, true)
        } else if (action === '放弃任务') {
          await handleAbandonTask(task)
        } else if (action === '修改任务') {
          handleEditTask(task)
        } else if (action === '撤回任务') {
          await handleDeleteTask(task)
        }
      }
    })
  }

  const handleCompleteTask = async (task: Task, recordOvertime: boolean) => {
    if (!user) return

    let rewardInfo = ''
    if (recordOvertime) {
      rewardInfo = `确认超时完成吗？将获得70%报酬（${Math.floor(task.reward * 0.7)}金币）`
    } else {
      rewardInfo = `确认完成任务吗？将获得100%报酬（${task.reward}金币）`
    }

    Taro.showModal({
      title: recordOvertime ? '超时完成任务' : '完成任务',
      content: `确认任务"${task.title}"已完成吗？\n${rewardInfo}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const earned = await taskApi.completeTask(task.id, user.id, recordOvertime)
            Taro.showToast({title: `获得${earned}金币`, icon: 'success'})
            await loadTasks()
            await refreshProfile()
          } catch (error) {
            Taro.showToast({title: '操作失败', icon: 'none'})
          }
        }
      }
    })
  }

  const handleAbandonTask = async (task: Task) => {
    if (!user) return

    const isOvertime = checkIsOvertime(task)
    // 日常任务不适用超时扣奖励规则
    const penalty = (isOvertime && task.task_type !== 'daily') ? Math.floor(task.reward * 0.3) : 0
    const isDaily = task.task_type === 'daily'

    Taro.showModal({
      title: '放弃任务',
      content: `确认放弃任务"${task.title}"吗？${penalty > 0 ? `\n将扣除${penalty}金币` : ''}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await taskApi.abandonTask(task.id, user.id, isOvertime)
            Taro.showToast({
              title: penalty > 0 ? `扣除${penalty}金币` : '已放弃',
              icon: penalty > 0 ? 'none' : 'success'
            })
            await loadTasks()
            await refreshProfile()
          } catch (error) {
            Taro.showToast({title: '操作失败', icon: 'none'})
          }
        }
      }
    })
  }

  const handleDeleteTask = async (task: Task) => {
    if (!user) return

    Taro.showModal({
      title: '撤回委托',
      content: '确定要撤回这个任务委托吗？此操作不可恢复。',
      confirmColor: '#ef4444',
      success: async (res) => {
        if (res.confirm) {
          try {
            setLoading(true)
            await taskApi.deleteTask(task.id)
            Taro.showToast({title: '委托已撤回', icon: 'success'})
            await loadTasks()
          } catch (error) {
            console.error('Delete task error:', error)
            Taro.showToast({title: '撤回失败', icon: 'none'})
          } finally {
            setLoading(false)
          }
        }
      }
    })
  }

  const checkIsOvertime = (task: Task): boolean => {
    // 如果任务还未接取，不算超时
    if (task.status === 'pending') return false
    
    if (task.task_type === 'limited' && task.duration_seconds && task.accepted_at) {
      const elapsed = Math.floor((Date.now() - new Date(task.accepted_at).getTime()) / 1000)
      return elapsed > task.duration_seconds
    }
    if (task.task_type === 'deadline' && task.deadline) {
      return Date.now() > new Date(task.deadline).getTime()
    }
    return false
  }

  const getDifficultyColor = (difficulty: string): string => {
    const map: Record<string, string> = {
      C: 'text-[hsl(var(--difficulty-c))]',
      B: 'text-[hsl(var(--difficulty-b))]',
      A: 'text-[hsl(var(--difficulty-a))]',
      S: 'text-[hsl(var(--difficulty-s))]'
    }
    return map[difficulty] || 'text-foreground'
  }

  const getDifficultyBg = (difficulty: string): string => {
    const map: Record<string, string> = {
      C: 'bg-[hsl(var(--difficulty-c))]',
      B: 'bg-[hsl(var(--difficulty-b))]',
      A: 'bg-[hsl(var(--difficulty-a))]',
      S: 'bg-[hsl(var(--difficulty-s))]'
    }
    return map[difficulty] || 'bg-muted'
  }

  const getCountdownColor = (task: Task): string => {
    const remaining = getRemainingSeconds(task)
    if (remaining <= 0) return 'text-[hsl(var(--countdown-danger))]'
    
    if (task.task_type === 'daily') {
      const hoursRemaining = remaining / 3600
      if (hoursRemaining <= 2) return 'text-[hsl(var(--countdown-danger))]'
      if (hoursRemaining <= 6) return 'text-[hsl(var(--countdown-warning))]'
      return 'text-[hsl(var(--countdown-safe))]'
    }
    
    if (task.task_type === 'weekly') {
      return 'hidden'
    }
    
    if (task.task_type === 'limited' && task.duration_seconds) {
      const percent = (remaining / task.duration_seconds) * 100
      if (percent <= 20) return 'text-[hsl(var(--countdown-danger))]'
      if (percent <= 50) return 'text-[hsl(var(--countdown-warning))]'
      return 'text-[hsl(var(--countdown-safe))]'
    }
    if (task.task_type === 'deadline' && task.deadline) {
      const hoursRemaining = remaining / 3600
      if (hoursRemaining <= 6) return 'text-[hsl(var(--countdown-danger))]'
      if (hoursRemaining <= 24) return 'text-[hsl(var(--countdown-warning))]'
      return 'text-[hsl(var(--countdown-safe))]'
    }
    return 'text-foreground'
  }

  const getRemainingSeconds = (task: Task): number => {
    // 如果任务还未接取，显示总时长
    if (task.status === 'pending') {
      if (task.task_type === 'limited' && task.duration_seconds) {
        return task.duration_seconds
      }
      if (task.task_type === 'deadline' && task.deadline) {
        return Math.max(0, Math.floor((new Date(task.deadline).getTime() - Date.now()) / 1000))
      }
      return 0
    }

    if (task.task_type === 'limited' && task.duration_seconds && task.accepted_at) {
      const elapsed = Math.floor((Date.now() - new Date(task.accepted_at).getTime()) / 1000)
      return Math.max(0, task.duration_seconds - elapsed)
    }
    if (task.task_type === 'deadline' && task.deadline) {
      return Math.max(0, Math.floor((new Date(task.deadline).getTime() - Date.now()) / 1000))
    }
    if (task.task_type === 'daily') {
      // 日常任务倒计时到当天23:59:59
      const now = new Date()
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
      return Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000))
    }
    if (task.task_type === 'weekly') {
      return 0
    }
    return 0
  }

  const formatCountdown = (seconds: number): string => {
    if (seconds <= 0) return '已超时'
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60

    if (days > 0) return `${days}天${hours}时${mins}分`
    if (hours > 0) return `${hours}时${mins}分${secs}秒`
    return `${mins}分${secs}秒`
  }

  // 计算当日剩余时间（用于日常任务统一倒计时）
  const getDailyRemainingSeconds = () => {
    const now = new Date()
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
    return Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000))
  }

  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const handleProfileClick = () => {
    Taro.navigateTo({url: '/pages/profile/index'})
  }

  const handleEditTask = (task: Task) => {
    Taro.navigateTo({
      url: `/pages/edit-task/index?id=${task.id}`
    })
  }

  const filterOptions: {label: string, value: TaskType, icon: string}[] = [
    {label: '限时', value: 'limited', icon: 'i-mdi-clock-outline'},
    {label: '长期', value: 'deadline', icon: 'i-mdi-calendar'},
    {label: '日常', value: 'daily', icon: 'i-mdi-refresh'},
    {label: '重复', value: 'weekly', icon: 'i-mdi-infinity'},
  ]

  const filteredTasks = useMemo(() => {
    const filtered = tasks.filter(task => task.task_type === filterType)
    
    // 如果是日常任务，按完成状态排序（未完成在上）
    if (filterType === 'daily') {
      return filtered.sort((a, b) => {
        // 未完成的任务（active）排在前面
        if (a.status === 'active' && b.status !== 'active') return -1
        if (a.status !== 'active' && b.status === 'active') return 1
        // 其他情况按创建时间排序
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })
    }
    
    return filtered
  }, [tasks, filterType])

  return (
    <View className="min-h-screen bg-gradient-background pb-32">
      <View className="px-4 pt-4 pb-3">
        <View className="flex flex-row items-center justify-between mb-4">
          <View className="flex flex-row items-center">

          </View>
          <View className="flex flex-row items-center gap-3">
            <View className="i-mdi-help-circle-outline text-2xl text-muted-foreground cursor-pointer" onClick={handleHelp} />
            <View className="i-mdi-theme-light-dark text-2xl text-muted-foreground cursor-pointer" onClick={handleThemeToggle} />
          </View>
        </View>

        <View className="flex flex-col items-center mb-6">
          <View className="flex flex-row items-center mb-2">
            <View className="i-mdi-clipboard-text text-4xl text-primary mr-2" />
            <Text className="text-3xl font-bold text-foreground">冒险委托</Text>
          </View>
          <Text className="text-base text-muted-foreground">接受任务，完成挑战，获得奖励！</Text>
        </View>
      </View>
      <View className="px-4">
        <View className="bg-gradient-card rounded-2xl mb-4" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-row items-center justify-between p-5 pb-3">
            <View className="flex flex-col space-y-1 flex-1 mr-3">
              <Text className="text-xl font-bold text-foreground">进行中的任务</Text>
              <Text className="text-sm text-muted-foreground">选择任务并踏上你的冒险</Text>
            </View>
            <Button
              className="bg-gradient-primary text-primary-foreground text-lg font-bold rounded-xl shadow-lg flex-shrink-0"
              onClick={handleCreateTask}>
              <View className="flex flex-row items-center py-3 px-5">
                <View className="i-mdi-plus text-2xl mr-2" />
                <Text>发布新任务</Text>
              </View>
            </Button>
          </View>

          <View className="px-3 pb-5">
            <View className="flex flex-row space-x-1.5">
              {filterOptions.map((option) => (
                <View
                  key={option.value}
                  className={`flex-1 flex flex-row items-center justify-center py-2 rounded-xl border transition-all duration-200 active:scale-95 ${
                    filterType === option.value
                      ? 'bg-primary text-primary-foreground border-primary shadow-md'
                      : 'bg-card text-muted-foreground border-border'
                  }`}
                  onClick={() => setFilterType(option.value)}>
                  <View className={`${option.icon} text-lg mr-1 ${filterType === option.value ? 'text-primary-foreground' : 'text-primary'}`} />
                  <Text className="text-base font-bold whitespace-nowrap">{option.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {filterType === 'daily' && filteredTasks.length > 0 && (
            <View className="px-5 pb-3">
              <View className="bg-gradient-card rounded-xl p-4 border border-border">
                <View className="flex flex-col items-center">
                  <View className="flex flex-row items-center mb-2">
                    <View className="i-mdi-calendar-today text-3xl mr-2 text-secondary" />
                    <Text className="text-xl font-semibold text-foreground">今日剩余时间</Text>
                  </View>
                  <Text className="text-5xl font-bold text-primary">
                    {formatCountdown(getDailyRemainingSeconds())}
                  </Text>
                </View>
              </View>
            </View>
          )}

          <View className="px-5 pb-5">
            {loading ? (
              <View key="loading-state" className="flex flex-col items-center py-12">
                <View className="i-mdi-loading animate-spin text-5xl text-primary mb-3" />
                <Text className="text-base text-muted-foreground">加载中...</Text>
              </View>
            ) : filteredTasks.length === 0 ? (
              <View key="empty-state" className="flex flex-col items-center py-12">
                <View className="i-mdi-clipboard-text-outline text-7xl text-muted-foreground mb-4" />
                <Text className="text-xl font-semibold text-foreground mb-2">
                  暂无此类型任务
                </Text>
                <Text className="text-base text-muted-foreground">
                  切换筛选条件或发布新任务
                </Text>
              </View>
            ) : (
              <View key="task-list" className="flex flex-col space-y-3">
                {filteredTasks.map((task) => (
                  <View
                    key={task.id}
                    className={`bg-card rounded-xl p-4 border border-border ${task.task_type === 'daily' && (task.status === 'completed' || task.status === 'abandoned') ? 'opacity-75' : ''}`}
                    onClick={() => handleTaskAction(task)}>
                  <View className="flex flex-row items-center justify-between w-full mb-3 px-1">
                    {/* 左侧：任务名称和难度标签 */}
                    <View className="flex-1 flex flex-row items-center min-w-0 mr-3">
                      <Text className="text-xl font-black text-foreground tracking-tight leading-tight truncate">{task.title}</Text>
                      <View className={`${getDifficultyBg(task.difficulty)} ml-2 rounded px-1.5 h-5 flex flex-row items-center justify-center flex-shrink-0 shadow-sm`}>
                        <Text className="text-[10px] font-bold text-white uppercase leading-none tracking-wider">{task.difficulty} 级委托</Text>
                      </View>
                    </View>

                    {/* 右侧：奖励金额 */}
                    <View className="flex-shrink-0 flex flex-row items-center">
                      <View className="flex flex-row items-center bg-primary/10 rounded-full px-2.5 py-1">
                        <View className="i-mdi-coin text-base text-primary mr-0.5" />
                        <Text className="text-lg font-black text-primary italic leading-none">{task.reward}</Text>
                      </View>
                    </View>
                  </View>

                  {(task.task_type === 'limited' || task.task_type === 'deadline') && (
                    <View className="flex flex-col items-center justify-center py-4 border-t border-border mt-3">
                      <View className="flex flex-row items-center mb-1">
                        <View className="i-mdi-clock-outline text-2xl mr-2 text-muted-foreground" />
                        <Text className="text-sm text-muted-foreground">
                          {task.status === 'pending' ? '任务时长' : '剩余时间'}
                        </Text>
                      </View>
                      <Text className={`text-4xl font-black ${task.status === 'pending' ? 'text-muted-foreground' : getCountdownColor(task)}`}>
                        {formatCountdown(getRemainingSeconds(task))}
                      </Text>
                      {task.status === 'pending' && (
                        <View className="mt-2 bg-[hsl(var(--countdown-warning))] rounded px-2 py-0.5">
                          <Text className="text-[10px] font-bold text-white uppercase">待接取</Text>
                        </View>
                      )}
                    </View>
                  )}

                  {task.task_type === 'daily' && (
                    <View className="flex flex-col items-center justify-center py-2 border-t border-border mt-3">
                      {task.status === 'active' ? (
                        <View className="flex flex-row items-center space-x-1.5 opacity-60">
                          <View className="i-mdi-timer-sand text-lg text-muted-foreground" />
                          <Text className="text-sm font-bold text-muted-foreground italic uppercase">进行中</Text>
                        </View>
                      ) : (
                        <View className="flex flex-row items-center space-x-1.5">
                          <View className={`${task.status === 'completed' ? 'i-mdi-check-circle' : 'i-mdi-close-circle'} text-lg ${task.status === 'completed' ? 'text-[hsl(var(--status-completed))]' : 'text-[hsl(var(--status-abandoned))]'}`} />
                          <Text className={`text-sm font-bold uppercase ${task.status === 'completed' ? 'text-[hsl(var(--status-completed))]' : 'text-[hsl(var(--status-abandoned))]'}`}>
                            {task.status === 'completed' ? '已完成' : '未完成'}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {task.task_type === 'weekly' && (
                    <View className="flex flex-row items-center justify-between py-3 border-t border-border mt-3">
                      <View className="flex flex-row items-center space-x-1.5">
                        <View className="i-mdi-check-circle-outline text-xl text-primary" />
                        <Text className="text-base text-muted-foreground font-medium">累计 {taskStats[`${task.title}-${task.difficulty}`]?.count || 0} 次</Text>
                      </View>
                      <View className="flex flex-row items-center">
                        <View className="i-mdi-coin text-xl text-primary mr-1" />
                        <Text className="text-xl font-black text-primary italic">
                          +{(taskStats[`${task.title}-${task.difficulty}`]?.count || 0) * task.reward}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
          </View>
        </View>
      </View>
    </View>
  );
}

export default withRouteGuard(Tasks)
