import {View, Text, Input, Picker, Button, ScrollView} from '@tarojs/components'
import {useState, useEffect} from 'react'
import Taro, {useDidShow} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {taskApi} from '@/db/api'
import type {TaskDifficulty, TaskType, Task} from '@/db/types'
import {withRouteGuard} from '@/components/RouteGuard'

function EditTask() {
  const {user} = useAuth()
  const [taskId, setTaskId] = useState('')
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('B')
  const [reward, setReward] = useState('')
  const [taskType, setTaskType] = useState<TaskType>('limited')
  const [durationInput, setDurationInput] = useState('')
  const [deadlineDate, setDeadlineDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [originalTask, setOriginalTask] = useState<Task | null>(null)

  const difficultyOptions = ['C', 'B', 'A', 'S']

  useDidShow(() => {
    const instance = Taro.getCurrentInstance()
    const id = instance.router?.params?.id
    if (id) {
      setTaskId(id)
      loadTask(id)
    }
  })

  const loadTask = async (id: string) => {
    try {
      const task = await taskApi.getTaskById(id)
      if (!task) {
        Taro.showToast({title: '任务不存在', icon: 'none'})
        setTimeout(() => Taro.navigateBack(), 1500)
        return
      }
      setOriginalTask(task)
      setTitle(task.title)
      setDifficulty(task.difficulty)
      setReward(task.reward.toString())
      setTaskType(task.task_type)
      
      if (task.task_type === 'limited' && task.duration_seconds) {
        setDurationInput(formatDuration(task.duration_seconds))
      }
      
      if (task.task_type === 'deadline' && task.deadline) {
        const date = new Date(task.deadline)
        setDeadlineDate(date.toISOString().split('T')[0])
      }
    } catch (error) {
      Taro.showToast({title: '加载任务失败', icon: 'none'})
    }
  }

  const formatDuration = (seconds: number): string => {
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    
    if (days > 0) return `${days}天`
    if (hours > 0) return `${hours}小时`
    return `${mins}分钟`
  }

  const handleDifficultyChange = (e: {detail: {value: string | number}}) => {
    const index = typeof e.detail.value === 'string' ? Number.parseInt(e.detail.value) : e.detail.value
    setDifficulty(difficultyOptions[index] as TaskDifficulty)
  }

  const handleDateChange = (e: {detail: {value: string}}) => {
    setDeadlineDate(e.detail.value)
  }

  const parseDurationInput = (input: string): number | null => {
    const trimmed = input.trim().toLowerCase()
    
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
    
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const minutes = Number.parseFloat(trimmed)
      return Math.floor(minutes * 60)
    }
    
    let totalSeconds = 0
    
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
      const seconds = parseDurationInput(durationInput)
      if (!seconds || seconds <= 0) {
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

    try {
      setLoading(true)

      const input: any = {
        title: title.trim(),
        difficulty,
        reward: rewardNum
      }

      if (taskType === 'limited') {
        const seconds = parseDurationInput(durationInput)
        input.duration_seconds = seconds
      }

      if (taskType === 'deadline') {
        input.deadline = `${deadlineDate} 23:59:59`
      }

      await taskApi.updateTask(taskId, input)
      Taro.showToast({title: '任务修改成功', icon: 'success'})
      setTimeout(() => {
        Taro.navigateBack()
      }, 1500)
    } catch (error) {
      Taro.showToast({title: '修改失败', icon: 'none'})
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
              <Text className="text-2xl font-bold text-foreground">修改任务</Text>
              <Text className="text-sm text-muted-foreground">调整任务的目标和奖励设置</Text>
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
              <View className="bg-muted/30 rounded-xl px-3 py-3">
                <Text className="text-base text-muted-foreground">
                  {taskType === 'limited' ? '限时任务' : taskType === 'deadline' ? '长期任务' : taskType === 'daily' ? '日常任务' : '周常任务'}（不可修改）
                </Text>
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
                <Text className="text-sm text-muted-foreground">支持：纯数字（默认分钟）、带单位（如"2小时"）、口语化（如"一个月"）</Text>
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

        <View className="p-6 border-t border-border flex flex-col space-y-3">
          <Button
            className="w-full bg-gradient-primary text-primary-foreground text-lg font-bold rounded-xl shadow-lg"
            onClick={handleSubmit}
            disabled={loading}>
            <View className="py-4">
              <Text>{loading ? '保存中...' : '保存修改'}</Text>
            </View>
          </Button>
        </View>
      </View>
    </View>
  )
}

export default withRouteGuard(EditTask)
