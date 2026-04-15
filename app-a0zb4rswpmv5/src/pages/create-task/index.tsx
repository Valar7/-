import {View, Text, Input, Picker, Button, ScrollView} from '@tarojs/components'
import {useState} from 'react'
import Taro from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {taskApi} from '@/db/api'
import type {TaskDifficulty, TaskType} from '@/db/types'
import {withRouteGuard} from '@/components/RouteGuard'

function CreateTask() {
  const {user} = useAuth()
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('B')
  const [reward, setReward] = useState('')
  const [taskType, setTaskType] = useState<TaskType>('limited')
  const [durationInput, setDurationInput] = useState('')
  const [deadlineDate, setDeadlineDate] = useState('')
  const [loading, setLoading] = useState(false)

  const difficultyOptions = ['C', 'B', 'A', 'S']

  const handleDifficultyChange = (e: {detail: {value: string | number}}) => {
    const index = typeof e.detail.value === 'string' ? Number.parseInt(e.detail.value) : e.detail.value
    setDifficulty(difficultyOptions[index] as TaskDifficulty)
  }

  const handleDateChange = (e: {detail: {value: string}}) => {
    setDeadlineDate(e.detail.value)
  }

  const parseDurationInput = (input: string): number | null => {
    // 智能解析时间输入
    const trimmed = input.trim().toLowerCase()
    
    // 1. 中文口语化表达识别
    const chineseExpressions: Record<string, number> = {
      '一个月': 30 * 24 * 3600,
      '两周': 14 * 24 * 3600,
      '半年': 182 * 24 * 3600,
      '一年': 365 * 24 * 3600,
      '半个月': 15 * 24 * 3600,
      '一周': 7 * 24 * 3600,
      '一天': 24 * 3600,
      '半天': 12 * 3600,
      '一小时': 3600,
      '半小时': 1800
    }
    
    for (const [expr, seconds] of Object.entries(chineseExpressions)) {
      if (trimmed === expr) {
        return seconds
      }
    }
    
    // 2. 纯数字：默认为分钟
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const minutes = Number.parseFloat(trimmed)
      return Math.floor(minutes * 60)
    }
    
    // 3. 带单位的输入
    let totalSeconds = 0
    
    // 匹配各种时间单位（增加月、年）
    const patterns = [
      {regex: /(\d+(\.\d+)?)\s*(年|y|Y)/, multiplier: 365 * 24 * 3600},
      {regex: /(\d+(\.\d+)?)\s*(月|M)/, multiplier: 30 * 24 * 3600},
      {regex: /(\d+(\.\d+)?)\s*周/, multiplier: 7 * 24 * 3600},
      {regex: /(\d+(\.\d+)?)\s*天/, multiplier: 24 * 3600},
      {regex: /(\d+(\.\d+)?)\s*(小时|h|时)/, multiplier: 3600},
      {regex: /(\d+(\.\d+)?)\s*(分钟|分|min|m)/, multiplier: 60},
      {regex: /(\d+(\.\d+)?)\s*(秒|s)/, multiplier: 1}
    ]
    
    let hasMatch = false
    for (const pattern of patterns) {
      const match = trimmed.match(pattern.regex)
      if (match) {
        totalSeconds += Number.parseFloat(match[1]) * pattern.multiplier
        hasMatch = true
      }
    }
    
    return hasMatch && totalSeconds > 0 ? Math.floor(totalSeconds) : null
  }

  const handleSubmit = async () => {
    if (!title.trim()) {
      Taro.showToast({title: '请输入任务名称', icon: 'none'})
      return
    }

    const rewardNum = Number.parseInt(reward)
    if (!reward || Number.isNaN(rewardNum) || rewardNum <= 0) {
      Taro.showToast({title: '请输入有效的报酬金额', icon: 'none'})
      return
    }

    if (taskType === 'limited') {
      if (!durationInput.trim()) {
        Taro.showToast({title: '请输入任务时间', icon: 'none'})
        return
      }
      const durationSeconds = parseDurationInput(durationInput)
      if (!durationSeconds) {
        Taro.showToast({title: '时间格式不正确', icon: 'none'})
        return
      }
    }

    if (taskType === 'deadline') {
      if (!deadlineDate) {
        Taro.showToast({title: '请选择截止日期', icon: 'none'})
        return
      }
    }

    if (!user) return

    setLoading(true)
    try {
      const input: any = {
        title: title.trim(),
        difficulty,
        reward: rewardNum,
        task_type: taskType
      }

      if (taskType === 'limited') {
        input.duration_seconds = parseDurationInput(durationInput)
      }

      if (taskType === 'deadline') {
        input.deadline = `${deadlineDate} 23:59:59`
      }

      const now = new Date()
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

      if (taskType === 'daily') {
        input.is_daily = true
        input.daily_date = todayStr
      }

      if (taskType === 'weekly') {
        input.is_daily = true
        input.daily_date = todayStr
      }

      await taskApi.createTask(user.id, input)
      Taro.showToast({title: '任务创建成功', icon: 'success'})
      setTimeout(() => {
        Taro.navigateBack()
      }, 1500)
    } catch (error) {
      Taro.showToast({title: '创建失败', icon: 'none'})
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    Taro.navigateBack()
  }

  return (
    <View className="min-h-screen bg-gradient-background flex items-center justify-center px-4">
      <View className="w-full max-w-2xl bg-gradient-card rounded-2xl overflow-hidden" style={{boxShadow: 'var(--shadow-card)'}}>
        <View className="p-6 border-b border-border">
          <View className="flex flex-row items-center justify-between">
            <View className="flex flex-col space-y-1">
              <Text className="text-2xl font-bold text-foreground">发布新任务</Text>
              <Text className="text-sm text-muted-foreground">为自己设定一个新的冒险目标，完成后获得奖励！</Text>
            </View>
            <View className="i-mdi-close text-2xl text-muted-foreground" onClick={handleClose} />
          </View>
        </View>

        <ScrollView className="w-full" scrollY style={{maxHeight: '60vh'}}>
          <View className="p-6 flex flex-col space-y-5">
            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">任务名称</Text>
              <View className="bg-input rounded-xl border-2 border-primary px-3 py-3">
                <Input
                  className="w-full text-foreground text-base"
                  placeholder="例如：完成项目文档"
                  value={title}
                  onInput={(e) => setTitle(e.detail.value)}
                />
              </View>
            </View>

            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">难度等级</Text>
              <Picker mode="selector" range={difficultyOptions} value={difficultyOptions.indexOf(difficulty)} onChange={handleDifficultyChange}>
                <View className="bg-input rounded-xl border border-border px-3 py-3 flex flex-row items-center justify-between">
                  <Text className="text-base text-foreground">{difficulty}级</Text>
                  <View className="i-mdi-chevron-down text-xl text-muted-foreground" />
                </View>
              </Picker>
            </View>

            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">奖励金币</Text>
              <View className="bg-input rounded-xl border border-border px-3 py-3">
                <Input
                  className="w-full text-foreground text-base"
                  type="number"
                  placeholder="0"
                  value={reward}
                  onInput={(e) => setReward(e.detail.value)}
                />
              </View>
            </View>

            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">任务类型</Text>
              <View className="grid grid-cols-2 gap-2">
                <View
                  className={`rounded-xl py-3 flex flex-row items-center justify-center ${
                    taskType === 'limited' ? 'bg-primary' : 'bg-input border border-border'
                  }`}
                  onClick={() => setTaskType('limited')}>
                  <View className="i-mdi-clock-outline text-xl mr-1" />
                  <Text className={`text-base font-medium ${taskType === 'limited' ? 'text-primary-foreground' : 'text-foreground'}`}>
                    限时
                  </Text>
                </View>
                <View
                  className={`rounded-xl py-3 flex flex-row items-center justify-center ${
                    taskType === 'deadline' ? 'bg-primary' : 'bg-input border border-border'
                  }`}
                  onClick={() => setTaskType('deadline')}>
                  <View className="i-mdi-calendar text-xl mr-1" />
                  <Text className={`text-base font-medium ${taskType === 'deadline' ? 'text-primary-foreground' : 'text-foreground'}`}>
                    长期
                  </Text>
                </View>
                <View
                  className={`rounded-xl py-3 flex flex-row items-center justify-center ${
                    taskType === 'daily' ? 'bg-primary' : 'bg-input border border-border'
                  }`}
                  onClick={() => setTaskType('daily')}>
                  <View className="i-mdi-refresh text-xl mr-1" />
                  <Text className={`text-base font-medium ${taskType === 'daily' ? 'text-primary-foreground' : 'text-foreground'}`}>
                    日常
                  </Text>
                </View>
                <View
                  className={`rounded-xl py-3 flex flex-row items-center justify-center ${
                    taskType === 'weekly' ? 'bg-primary' : 'bg-input border border-border'
                  }`}
                  onClick={() => setTaskType('weekly')}>
                  <View className="i-mdi-infinity text-xl mr-1" />
                  <Text className={`text-base font-medium ${taskType === 'weekly' ? 'text-primary-foreground' : 'text-foreground'}`}>
                    重复
                  </Text>
                </View>
              </View>
            </View>

            {taskType === 'limited' && (
              <View className="flex flex-col space-y-2">
                <Text className="text-base text-foreground font-medium">任务时间</Text>
                <View className="bg-input rounded-xl border border-border px-3 py-3">
                  <Input
                    className="w-full text-foreground text-base"
                    placeholder="例如：2小时、一个月、两周、半年"
                    value={durationInput}
                    onInput={(e) => setDurationInput(e.detail.value)}
                  />
                </View>

              </View>
            )}

            {taskType === 'deadline' && (
              <View className="flex flex-col space-y-2">
                <Text className="text-base text-foreground font-medium">截止日期</Text>
                <Picker mode="date" value={deadlineDate} onChange={handleDateChange}>
                  <View className="bg-input rounded-xl border border-border px-3 py-3 flex flex-row items-center justify-between">
                    <Text className="text-base text-foreground">{deadlineDate || '选择日期'}</Text>
                    <View className="i-mdi-calendar text-xl text-muted-foreground" />
                  </View>
                </Picker>
              </View>
            )}
          </View>
        </ScrollView>

        <View className="p-6 border-t border-border bg-card">
          <View className="flex flex-row items-center gap-3">
            <Button
              className="flex-1 bg-card text-foreground border border-border text-base font-medium rounded-xl"
              onClick={handleClose}>
              <View className="py-3">
                <Text>取消</Text>
              </View>
            </Button>
            <Button
              className="flex-1 bg-gradient-primary text-primary-foreground text-base font-bold rounded-xl"
              onClick={handleSubmit}
              disabled={loading}>
              <View className="py-3">
                <Text>{loading ? '创建中...' : '创建任务'}</Text>
              </View>
            </Button>
          </View>
        </View>
      </View>
    </View>
  );
}

export default withRouteGuard(CreateTask)
