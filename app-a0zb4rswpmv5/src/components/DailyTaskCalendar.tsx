import {View, Text} from '@tarojs/components'
import {useMemo} from 'react'

interface DailyTaskCalendarProps {
  year: number
  month: number
  dailyTasksData: Record<string, {total: number; completed: number}>
  onDateClick: (date: string) => void
  selectedDate?: string
}

export default function DailyTaskCalendar({year, month, dailyTasksData, onDateClick, selectedDate}: DailyTaskCalendarProps) {
  const calendar = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1)
    const lastDay = new Date(year, month, 0)
    const daysInMonth = lastDay.getDate()
    const startDayOfWeek = firstDay.getDay()

    const weeks: Array<Array<{date: number; dateStr: string} | null>> = []
    let currentWeek: Array<{date: number; dateStr: string} | null> = []

    // 填充第一周的空白
    for (let i = 0; i < startDayOfWeek; i++) {
      currentWeek.push(null)
    }

    // 填充日期
    for (let date = 1; date <= daysInMonth; date++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
      currentWeek.push({date, dateStr})

      if (currentWeek.length === 7) {
        weeks.push(currentWeek)
        currentWeek = []
      }
    }

    // 填充最后一周的空白
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(null)
      }
      weeks.push(currentWeek)
    }

    return weeks
  }, [year, month])

  const getDateColor = (dateStr: string): string => {
    const data = dailyTasksData[dateStr]
    if (!data || data.total === 0) return 'bg-muted'
    if (data.completed === data.total) return 'bg-[hsl(var(--status-completed))]'
    if (data.completed > 0) return 'bg-[hsl(var(--countdown-warning))]'
    return 'bg-[hsl(var(--countdown-danger))]'
  }

  const weekDays = ['日', '一', '二', '三', '四', '五', '六']

  return (
    <View className="bg-card rounded-xl p-4 border border-border">
      <View className="flex flex-col space-y-2">
        <View className="flex flex-row items-center justify-between mb-3">
          <Text className="text-lg font-bold text-foreground">
            {year}年{month}月
          </Text>
          <View className="flex flex-row items-center space-x-2">
            <View className="flex flex-row items-center">
              <View className="w-3 h-3 rounded-full bg-[hsl(var(--status-completed))] mr-1" />
              <Text className="text-xs text-muted-foreground">全完成</Text>
            </View>
            <View className="flex flex-row items-center">
              <View className="w-3 h-3 rounded-full bg-[hsl(var(--countdown-warning))] mr-1" />
              <Text className="text-xs text-muted-foreground">部分</Text>
            </View>
            <View className="flex flex-row items-center">
              <View className="w-3 h-3 rounded-full bg-[hsl(var(--countdown-danger))] mr-1" />
              <Text className="text-xs text-muted-foreground">未完成</Text>
            </View>
          </View>
        </View>

        <View className="flex flex-row items-center mb-2">
          {weekDays.map((day) => (
            <View key={day} className="flex-1 flex flex-col items-center">
              <Text className="text-sm font-medium text-muted-foreground">{day}</Text>
            </View>
          ))}
        </View>

        {calendar.map((week, weekIndex) => (
          <View key={weekIndex} className="flex flex-row items-center">
            {week.map((day, dayIndex) => (
              <View key={dayIndex} className="flex-1 flex flex-col items-center p-1">
                {day ? (
                  <View
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${getDateColor(day.dateStr)} ${
                      selectedDate === day.dateStr ? 'ring-2 ring-primary' : ''
                    }`}
                    onClick={() => onDateClick(day.dateStr)}>
                    <Text className="text-sm font-medium text-white">{day.date}</Text>
                  </View>
                ) : (
                  <View className="w-10 h-10" />
                )}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  )
}
