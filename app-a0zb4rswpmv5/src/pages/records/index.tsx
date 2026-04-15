import {View, Text, ScrollView, Button, Input} from '@tarojs/components'
import {useState, useCallback, useMemo} from 'react'
import Taro, {useDidShow} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useTheme} from '@/contexts/ThemeContext'
import {taskRecordApi, rewardApi} from '@/db/api'
import type {TaskRecord, TaskDifficulty, RewardRedemption} from '@/db/types'
import {withRouteGuard} from '@/components/RouteGuard'
import DailyTaskCalendar from '@/components/DailyTaskCalendar'
import {supabase} from '@/client/supabase'

function Records() {
  const {user, profile, signOut, refreshProfile} = useAuth()
  const {toggleTheme} = useTheme()
  const [records, setRecords] = useState<TaskRecord[]>([])
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'task' | 'reward'>('task')
  const [filterType, setFilterType] = useState<'completed' | 'abandoned' | 'daily'>('completed')
  const [filterDifficulty, setFilterDifficulty] = useState<TaskDifficulty | 'all'>('all')
  const [dailyTasksStats, setDailyTasksStats] = useState<Record<string, {total: number; completed: number}>>({})
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [dailyTasksForDate, setDailyTasksForDate] = useState<TaskRecord[]>([])
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState('')

  const currentDate = useMemo(() => {
    const now = new Date()
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1
    }
  }, [])

  const loadRecords = useCallback(async () => {
    if (!user) return
    try {
      setLoading(true)
      const data = await taskRecordApi.getRecords(user.id)
      setRecords(data)

      // 加载日常任务统计数据
      const stats = await taskRecordApi.getDailyTasksStatsByMonth(user.id, currentDate.year, currentDate.month)
      setDailyTasksStats(stats)

      // 加载兑换记录
      const redemptionData = await rewardApi.getRedemptions(user.id)
      setRedemptions(redemptionData)
    } catch (error) {
      Taro.showToast({title: '加载记录失败', icon: 'none'})
    } finally {
      setLoading(false)
    }
  }, [user, currentDate])

  useDidShow(() => {
    loadRecords()
  })

  const handleDateClick = useCallback(
    async (date: string) => {
      if (!user) return
      setSelectedDate(date)
      try {
        const tasks = await taskRecordApi.getDailyRecordsByDate(user.id, date)
        setDailyTasksForDate(tasks)
      } catch (error) {
        Taro.showToast({title: '加载任务失败', icon: 'none'})
      }
    },
    [user]
  )

  const handleDeleteRecord = useCallback(
    async (recordId: string) => {
      Taro.showModal({
        title: '删除记录',
        content: '确认删除这条任务记录吗？删除后将无法找回。',
        confirmColor: '#ef4444',
        success: async (res) => {
          if (res.confirm) {
            try {
              // 1. 调用后端删除 API
              await taskRecordApi.deleteRecord(recordId)
              
              // 2. 本地同步更新状态以防后端刷新延迟
              setRecords(prev => prev.filter(r => r.id !== recordId))
              setDailyTasksForDate(prev => prev.filter(r => r.id !== recordId))
              
              // 3. 立即重新加载全量统计数据 (包含日历统计更新)
              await loadRecords()
              
              // 4. 如果是日常任务，刷新选中日期的详情
              if (selectedDate) {
                await handleDateClick(selectedDate)
              }

              Taro.showToast({title: '删除成功', icon: 'success'})
            } catch (error) {
              Taro.showToast({title: '删除失败', icon: 'none'})
            }
          }
        }
      })
    },
    [loadRecords, selectedDate, handleDateClick]
  )

  const formatRecordDate = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getMonth() + 1}/${date.getDate()}`
  }

  const formatRecordYear = (dateString: string) => {
    return new Date(dateString).getFullYear()
  }

  const filteredRecords = useMemo(() => {
    // 日常任务使用日历视图，不在通用列表中显示
    if (filterType === 'daily') {
      return []
    }

    // 初始排除日常任务，使其仅在“日常任务”标签页通过日历展示
    let filtered = records.filter(r => r.task_type !== 'daily')

    if (filterType === 'completed') {
      filtered = filtered.filter((r) => r.is_completed)
    } else if (filterType === 'abandoned') {
      filtered = filtered.filter((r) => !r.is_completed)
    }

    if (filterDifficulty !== 'all') {
      filtered = filtered.filter((r) => r.difficulty === filterDifficulty)
    }

    return filtered
  }, [records, filterType, filterDifficulty])

  const weeklyStats = useMemo(() => {
    return []
  }, [])

  const stats = useMemo(() => {
    const completed = records.filter((r) => r.is_completed).length
    const earned = records.filter((r) => r.is_completed).reduce((sum, r) => sum + r.reward_earned, 0)
    // 消费包括：任务扣除的罚金 + 商品兑换的花费
    const penalty = records.filter((r) => !r.is_completed && r.reward_earned < 0).reduce((sum, r) => sum + Math.abs(r.reward_earned), 0)
    const redemptionSpent = redemptions.reduce((sum, r) => sum + r.cost, 0)
    const spent = penalty + redemptionSpent
    return {completed, earned, spent}
  }, [records, redemptions])

  const handleFilterType = () => {
    Taro.showActionSheet({
      itemList: ['已完成', '未完成', '日常任务'],
      success: (res) => {
        const types: Array<'completed' | 'abandoned' | 'daily'> = ['completed', 'abandoned', 'daily']
        setFilterType(types[res.tapIndex])
        if (types[res.tapIndex] === 'daily') {
          setSelectedDate('')
          setDailyTasksForDate([])
        }
      }
    })
  }

  const handleFilterDifficulty = () => {
    Taro.showActionSheet({
      itemList: ['全部难度', 'C级', 'B级', 'A级', 'S级'],
      success: (res) => {
        const difficulties: Array<TaskDifficulty | 'all'> = ['all', 'C', 'B', 'A', 'S']
        setFilterDifficulty(difficulties[res.tapIndex])
      }
    })
  }

  const formatRedemptionTime = (timestamp: string): string => {
    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${year}-${month}-${day} ${hours}:${minutes}`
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

  const handleResetAccount = () => {
    setShowResetDialog(true)
    setResetConfirmText('')
  }

  const handleConfirmReset = async () => {
    // 验证确认文本
    if (resetConfirmText !== '重置账户') {
      Taro.showToast({
        title: '请输入"重置账户"以确认',
        icon: 'none',
        duration: 2000
      })
      return
    }

    try {
      // 关闭对话框
      setShowResetDialog(false)
      
      // 显示加载提示
      Taro.showLoading({title: '正在重置账户...', mask: true})

      // 调用 Edge Function 清理服务器数据
      const {data, error} = await supabase.functions.invoke('reset-account', {
        method: 'POST'
      })

      console.log('Edge Function 响应:', data, error)

      // 检查响应
      if (error) {
        console.error('Edge Function 错误:', error)
        throw new Error('重置失败，请重试')
      }

      if (data && !data.success) {
        console.error('重置失败:', data)
        throw new Error(data.error || '重置失败')
      }

      Taro.hideLoading()

      // 显示成功提示并准备登出
      Taro.showModal({
        title: '重置成功',
        content: '账户已重置，请重新登录以同步状态。',
        showCancel: false,
        success: async (res) => {
          if (res.confirm) {
            // 退出登录
            try {
              await signOut()
            } catch (error) {
              console.error('Sign out error during reset:', error)
            }

            // 清空本地存储
            try {
              await Taro.clearStorage()
            } catch (error) {
              console.error('Failed to clear storage:', error)
            }

            // 强制跳转到登录页，清空所有页面栈
            Taro.reLaunch({
              url: '/pages/login/index'
            })
          }
        }
      })
    } catch (error) {
      console.error('Reset account failed:', error)
      Taro.hideLoading()
      Taro.showToast({
        title: error instanceof Error ? error.message : '重置失败，请重试',
        icon: 'none',
        duration: 2000
      })
    }
  }

  return (
    <View className="min-h-screen bg-gradient-background pb-32">
      <View className="px-4 pt-4 pb-3">
        <View className="flex flex-row items-center justify-between mb-4">
          <View className="flex flex-row items-center">

          </View>
          <View className="flex flex-row items-center gap-3">
            <View className="i-mdi-help-circle-outline text-2xl text-muted-foreground cursor-pointer" onClick={() => Taro.navigateTo({url: '/pages/help/index'})} />
            <View className="i-mdi-theme-light-dark text-2xl text-muted-foreground cursor-pointer" onClick={toggleTheme} />
          </View>
        </View>

        <View className="flex flex-col items-center mb-6">
          <View className="flex flex-row items-center mb-2">
            <View className="i-mdi-history text-4xl text-primary mr-2" />
            <Text className="text-3xl font-bold text-foreground">历程</Text>
          </View>
          <Text className="text-base text-muted-foreground">回顾你的冒险足迹</Text>
        </View>
      </View>
      <View className="px-4">
        <View className="flex flex-row items-center space-x-3 mb-4">
          <View className="flex-1 bg-gradient-card rounded-xl p-4 flex flex-col items-center" style={{boxShadow: 'var(--shadow-card)'}}>
            <View className="flex flex-row items-center mb-1">
              <View className="i-mdi-check-circle text-xl text-[hsl(var(--status-completed))] mr-1" />
              <Text className="text-sm text-muted-foreground">完成</Text>
            </View>
            <Text className="text-3xl font-bold text-[hsl(var(--status-completed))]">{stats.completed}</Text>
          </View>
          <View className="flex-1 bg-gradient-card rounded-xl p-4 flex flex-col items-center" style={{boxShadow: 'var(--shadow-card)'}}>
            <View className="flex flex-row items-center mb-1">
              <View className="i-mdi-coin text-xl text-primary mr-1" />
              <Text className="text-sm text-muted-foreground">获得</Text>
            </View>
            <Text className="text-3xl font-bold text-primary">{stats.earned}</Text>
          </View>
          <View className="flex-1 bg-gradient-card rounded-xl p-4 flex flex-col items-center" style={{boxShadow: 'var(--shadow-card)'}}>
            <View className="flex flex-row items-center mb-1">
              <View className="i-mdi-cart text-xl text-destructive mr-1" />
              <Text className="text-sm text-muted-foreground">消费</Text>
            </View>
            <Text className="text-3xl font-bold text-destructive">{stats.spent}</Text>
          </View>
        </View>

        <View className="bg-gradient-card rounded-2xl p-5 mb-4" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-col space-y-3 mb-5">
            <Text className="text-xl font-bold text-foreground">历史记录</Text>
            <Text className="text-sm text-muted-foreground">查看任务完成和商品兑换记录</Text>
          </View>

          <View className="flex flex-row items-center mb-5 border-b border-border">
            <View
              className={`flex-1 py-3 flex flex-col items-center ${activeTab === 'task' ? 'border-b-2 border-primary' : ''}`}
              onClick={() => setActiveTab('task')}>
              <Text className={`text-base font-medium ${activeTab === 'task' ? 'text-primary' : 'text-muted-foreground'}`}>
                任务记录 ({filteredRecords.length})
              </Text>
            </View>
            <View
              className={`flex-1 py-3 flex flex-col items-center ${activeTab === 'reward' ? 'border-b-2 border-primary' : ''}`}
              onClick={() => setActiveTab('reward')}>
              <Text className={`text-base font-medium ${activeTab === 'reward' ? 'text-primary' : 'text-muted-foreground'}`}>
                兑换记录 ({redemptions.length})
              </Text>
            </View>
          </View>

          {activeTab === 'task' && (
            <>
              <View className="flex flex-row items-center gap-3 mb-5">
                <Button
                  className="flex-1 bg-card text-foreground border border-border text-base rounded-xl"
                  onClick={handleFilterType}>
                  <View className="py-3">
                    <Text>
                      {filterType === 'completed'
                        ? '已完成'
                        : filterType === 'abandoned'
                          ? '未完成'
                          : '日常任务'}
                    </Text>
                  </View>
                </Button>
                <Button
                  className="flex-1 bg-card text-foreground border border-border text-base rounded-xl"
                  onClick={handleFilterDifficulty}>
                  <View className="py-3">
                    <Text>{filterDifficulty === 'all' ? '全部难度' : `${filterDifficulty}级`}</Text>
                  </View>
                </Button>
              </View>

              {filterType === 'daily' ? (
                <View className="flex flex-col space-y-4">
                  <DailyTaskCalendar
                    year={currentDate.year}
                    month={currentDate.month}
                    dailyTasksData={dailyTasksStats}
                    onDateClick={handleDateClick}
                    selectedDate={selectedDate}
                  />

                  {selectedDate && (
                    <View className="bg-card rounded-xl p-4 border border-border">
                      <Text className="text-base font-bold text-foreground mb-3">
                        {selectedDate} 的任务详情
                      </Text>
                      {dailyTasksForDate.length === 0 ? (
                        <Text className="text-sm text-muted-foreground">该日期没有任务记录</Text>
                      ) : (
                         <View className="flex flex-col space-y-2">
                          {dailyTasksForDate.map((task) => (
                            <View key={task.id} className="bg-background rounded-xl p-3 border border-border flex flex-col mb-2">
                              <View className="flex flex-row items-center justify-between mb-2">
                                <Text className="text-base font-bold text-foreground flex-1 mr-2">{task.title}</Text>
                                <View className="flex flex-row items-center flex-shrink-0">
                                  <View className="i-mdi-coin text-base text-primary mr-1" />
                                  <Text className={`text-base font-bold ${task.reward_earned >= 0 ? 'text-primary' : 'text-destructive'}`}>
                                    {task.reward_earned >= 0 ? '+' : ''}{task.reward_earned}
                                  </Text>
                                </View>
                              </View>
                              <View className="flex flex-row items-center justify-between">
                                <View className="flex flex-row items-center">
                                  <View className={`${getDifficultyBg(task.difficulty)} rounded-lg px-2 py-1 mr-2 flex-shrink-0`}>
                                    <Text className="text-[10px] font-bold text-white">{task.difficulty}级</Text>
                                  </View>
                                  <View
                                    className={`rounded-lg px-2 py-1 flex-shrink-0 ${task.is_completed ? 'bg-[hsl(var(--status-completed))]' : 'bg-[hsl(var(--status-abandoned))]'}`}>
                                    <Text className="text-[10px] font-medium text-white">
                                      {task.is_completed ? '已完成' : '未完成'}
                                    </Text>
                                  </View>
                                  {task.is_overtime && task.task_type !== 'daily' && (
                                    <View className="bg-[hsl(var(--countdown-danger))] rounded-lg px-2 py-1 ml-2 flex-shrink-0">
                                      <Text className="text-[10px] font-bold text-white">已超时</Text>
                                    </View>
                                  )}
                                </View>
                                <View className="flex flex-row items-center">
                                  <View className="flex flex-col items-end flex-shrink-0 mr-2">
                                    <Text className="text-[10px] text-muted-foreground leading-none">
                                      {task.task_type === 'daily' && task.daily_date 
                                        ? task.daily_date.split('-')[0] 
                                        : formatRecordYear(task.completed_at)}
                                    </Text>
                                    <Text className="text-[10px] text-muted-foreground font-medium">
                                      {task.task_type === 'daily' && task.daily_date 
                                        ? `${task.daily_date.split('-')[1]}/${task.daily_date.split('-')[2]}` 
                                        : formatRecordDate(task.completed_at)}
                                    </Text>
                                  </View>
                                  <View 
                                    className="w-8 h-8 flex items-center justify-center bg-muted/30 rounded-full active:bg-destructive/20 flex-shrink-0" 
                                    onClick={() => handleDeleteRecord(task.id)} 
                                  >
                                    <View className="i-mdi-delete text-base text-muted-foreground" />
                                  </View>
                                </View>
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              ) : loading ? (
                <View className="flex flex-col items-center py-10">
                  <View className="i-mdi-loading animate-spin text-5xl text-primary mb-3" />
                  <Text className="text-base text-muted-foreground">加载中...</Text>
                </View>
              ) : filteredRecords.length === 0 ? (
                <View className="flex flex-col items-center py-10">
                  <View className="i-mdi-history text-6xl text-muted-foreground mb-3" />
                  <Text className="text-xl font-semibold text-foreground mb-2">暂无记录</Text>
                  <Text className="text-base text-muted-foreground">完成任务后会显示在这里</Text>
                </View>
              ) : (
                <View className="w-full">
                  <View className="flex flex-col space-y-2">
                    {filteredRecords.map((record) => (
                        <View key={record.id} className="bg-card rounded-xl p-3 border border-border flex flex-col">
                          <View className="flex flex-row items-center justify-between mb-2">
                            <View className="flex flex-row items-center flex-1 mr-2">
                              <View className="mr-2 flex-shrink-0">
                                {record.task_type === 'daily' && <View className="i-mdi-refresh text-xl text-primary" />}
                                {record.task_type === 'weekly' && <View className="i-mdi-infinity text-xl text-primary" />}
                                {record.task_type === 'limited' && <View className="i-mdi-clock-outline text-xl text-primary" />}
                                {record.task_type === 'deadline' && <View className="i-mdi-calendar text-xl text-primary" />}
                              </View>
                              <Text className="text-base font-bold text-foreground flex-1">{record.title}</Text>
                            </View>
                            <View className="flex flex-row items-center flex-shrink-0">
                              <View className="i-mdi-coin text-base text-primary mr-1" />
                              <Text className={`text-base font-bold ${record.reward_earned >= 0 ? 'text-primary' : 'text-destructive'}`}>
                                {record.reward_earned >= 0 ? '+' : ''}{record.reward_earned}
                              </Text>
                            </View>
                          </View>
                          <View className="flex flex-row items-center justify-between">
                            <View className="flex flex-row items-center">
                              <View className={`${getDifficultyBg(record.difficulty)} rounded-lg px-2 py-1 mr-2 flex-shrink-0`}>
                                <Text className="text-[10px] font-bold text-white">{record.difficulty}级</Text>
                              </View>
                              <View
                                className={`rounded-lg px-2 py-1 flex-shrink-0 ${record.is_completed ? 'bg-[hsl(var(--status-completed))]' : 'bg-[hsl(var(--status-abandoned))]'}`}>
                                <Text className="text-[10px] font-medium text-white">
                                  {record.is_completed ? '已完成' : '未完成'}
                                </Text>
                              </View>
                              {record.is_overtime && record.task_type !== 'daily' && (
                                <View className="bg-[hsl(var(--countdown-danger))] rounded-lg px-2 py-1 ml-2 flex-shrink-0">
                                  <Text className="text-[10px] font-bold text-white">已超时</Text>
                                </View>
                              )}
                            </View>
                            <View className="flex flex-row items-center">
                              <View className="flex flex-col items-end flex-shrink-0 mr-2">
                                <Text className="text-[10px] text-muted-foreground leading-none">{formatRecordYear(record.completed_at)}</Text>
                                <Text className="text-[10px] text-muted-foreground font-medium">{formatRecordDate(record.completed_at)}</Text>
                              </View>
                              <View 
                                className="w-8 h-8 flex items-center justify-center bg-muted/30 rounded-full active:bg-destructive/20 flex-shrink-0" 
                                onClick={() => handleDeleteRecord(record.id)} 
                              >
                                <View className="i-mdi-delete text-base text-muted-foreground" />
                              </View>
                            </View>
                          </View>
                        </View>
                      ))}
                  </View>
                </View>
              )}
            </>
          )}

          {activeTab === 'reward' && (
            <>
              {loading ? (
                <View className="flex flex-col items-center py-10">
                  <View className="i-mdi-loading animate-spin text-5xl text-primary mb-3" />
                  <Text className="text-base text-muted-foreground">加载中...</Text>
                </View>
              ) : redemptions.length === 0 ? (
                <View className="flex flex-col items-center py-10">
                  <View className="i-mdi-gift-outline text-6xl text-muted-foreground mb-3" />
                  <Text className="text-xl font-semibold text-foreground mb-2">暂无兑换记录</Text>
                  <Text className="text-base text-muted-foreground">兑换商品后会显示在这里</Text>
                </View>
              ) : (
                <View className="w-full">
                  <View className="flex flex-col space-y-3">
                    {redemptions.map((redemption) => (
                      <View key={redemption.id} className="bg-card rounded-xl p-4 border border-border">
                        <View className="flex flex-row items-center justify-between mb-2">
                          <View className="flex flex-row items-center flex-1">
                            <Text className="text-3xl mr-2">{redemption.icon || '🎁'}</Text>
                            <Text className="text-base font-bold text-foreground">{redemption.reward_title}</Text>
                          </View>
                          <View className="flex flex-row items-center">
                            <View className="i-mdi-coin text-lg text-primary mr-1" />
                            <Text className="text-base font-bold text-primary">{redemption.cost}</Text>
                          </View>
                        </View>
                        <Text className="text-sm text-muted-foreground">
                          兑换时间：{formatRedemptionTime(redemption.redeemed_at)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {/* 重置账户按钮 */}
        <View className="bg-gradient-card rounded-2xl p-5 mb-4" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-col items-center space-y-3">
            <View className="flex flex-row items-center">
              <View className="i-mdi-refresh text-2xl text-[hsl(var(--countdown-warning))] mr-2" />
              <Text className="text-lg font-bold text-foreground">{"退出冒险"}</Text>
            </View>
            <Text className="text-sm text-muted-foreground text-center">
              清空所有任务、商品、记录和金币，账户恢复到初始状态
            </Text>
            <Button
              className="w-full bg-[hsl(var(--countdown-warning))] text-white text-base font-bold rounded-xl"
              onClick={handleResetAccount}>
              <View className="py-3">
                <Text>重置账户</Text>
              </View>
            </Button>
          </View>
        </View>
      </View>
      {/* 重置账户确认对话框 */}
      {showResetDialog && (
        <View className="fixed inset-0 bg-black/50 flex flex-col items-center justify-center z-50 p-4" onClick={() => setShowResetDialog(false)}>
          <View className="bg-gradient-card rounded-2xl w-full max-w-md flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <View className="p-6 border-b border-border flex flex-row items-center justify-between">
              <Text className="text-xl font-bold text-foreground">确认重置账户</Text>
              <View className="i-mdi-close text-2xl text-muted-foreground" onClick={() => setShowResetDialog(false)} />
            </View>

            <View className="p-6 flex flex-col space-y-4">
              <View className="bg-[hsl(var(--countdown-warning))]/10 border border-[hsl(var(--countdown-warning))] rounded-xl p-4">
                <View className="flex flex-row items-start mb-2">
                  <View className="i-mdi-alert text-2xl text-[hsl(var(--countdown-warning))] mr-2 flex-shrink-0" />
                  <Text className="text-base font-bold text-foreground">警告：此操作不可恢复！</Text>
                </View>
                <Text className="text-sm text-muted-foreground leading-relaxed">
                  重置账户将清空以下所有数据：
                </Text>
              </View>

              <View className="flex flex-col space-y-2 pl-4">
                <View className="flex flex-row items-center">
                  <View className="i-mdi-checkbox-marked-circle text-lg text-[hsl(var(--countdown-warning))] mr-2" />
                  <Text className="text-sm text-foreground">所有已发布的任务</Text>
                </View>
                <View className="flex flex-row items-center">
                  <View className="i-mdi-checkbox-marked-circle text-lg text-[hsl(var(--countdown-warning))] mr-2" />
                  <Text className="text-sm text-foreground">所有任务执行记录</Text>
                </View>
                <View className="flex flex-row items-center">
                  <View className="i-mdi-checkbox-marked-circle text-lg text-[hsl(var(--countdown-warning))] mr-2" />
                  <Text className="text-sm text-foreground">所有添加的商品</Text>
                </View>
                <View className="flex flex-row items-center">
                  <View className="i-mdi-checkbox-marked-circle text-lg text-[hsl(var(--countdown-warning))] mr-2" />
                  <Text className="text-sm text-foreground">所有兑换记录</Text>
                </View>
                <View className="flex flex-row items-center">
                  <View className="i-mdi-checkbox-marked-circle text-lg text-[hsl(var(--countdown-warning))] mr-2" />
                  <Text className="text-sm text-foreground">账户金币余额（重置为0）</Text>
                </View>
              </View>

              <View className="flex flex-col space-y-2">
                <Text className="text-sm text-foreground font-medium">
                  请输入"重置账户"以确认操作：
                </Text>
                <View className="bg-input rounded-xl border-2 border-[hsl(var(--countdown-warning))] px-3 py-3">
                  <Input
                    className="w-full text-foreground text-base"
                    placeholder="请输入：重置账户"
                    value={resetConfirmText}
                    onInput={(e) => setResetConfirmText(e.detail.value)}
                  />
                </View>
              </View>
            </View>

            <View className="p-6 border-t border-border bg-card">
              <View className="flex flex-row items-center gap-3">
                <Button
                  className="flex-1 bg-card text-foreground border border-border text-base rounded-xl"
                  onClick={() => setShowResetDialog(false)}>
                  <View className="py-3">
                    <Text>取消</Text>
                  </View>
                </Button>
                <Button
                  className="flex-1 bg-[hsl(var(--countdown-warning))] text-white text-base font-bold rounded-xl"
                  onClick={handleConfirmReset}>
                  <View className="py-3">
                    <Text>确认重置</Text>
                  </View>
                </Button>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

export default withRouteGuard(Records)
