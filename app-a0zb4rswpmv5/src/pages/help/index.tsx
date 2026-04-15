import {View, Text, ScrollView, Button} from '@tarojs/components'
import Taro from '@tarojs/taro'

export default function Help() {
  const handleClose = () => {
    Taro.navigateBack()
  }

  return (
    <View className="min-h-screen bg-gradient-background">
      <ScrollView className="w-full" scrollY>
        <View className="px-4 py-6">
          <View className="bg-gradient-card rounded-2xl p-6 mb-4" style={{boxShadow: 'var(--shadow-card)'}}>
            <View className="flex flex-row items-center justify-between mb-4">
              <Text className="text-2xl font-bold text-foreground">公告</Text>
              <View className="w-8 h-8 bg-muted rounded-full flex items-center justify-center" onClick={handleClose}>
                <View className="i-mdi-close text-xl text-foreground" />
              </View>
            </View>
            
            <View className="flex flex-col space-y-4">
              <View className="flex flex-col space-y-2">
                <Text className="text-lg font-bold text-primary">📋 任务管理</Text>
                <Text className="text-base text-foreground leading-relaxed">
                  • 点击"发布新任务"创建任务{'\n'}
                  • 设置任务名称、难度等级和奖励金币{'\n'}
                  • 选择任务类型：限时、长期或日常{'\n'}
                  • 完成任务获得金币奖励
                </Text>
              </View>

              <View className="flex flex-col space-y-2">
                <Text className="text-lg font-bold text-primary">⏰ 任务类型说明</Text>
                <Text className="text-base text-foreground leading-relaxed">
                  • 限时任务：输入持续时长（支持"2小时"、"一个月"、"两周"等），倒计时结束前完成{'\n'}
                  • 长期任务：设置截止日期，在日期前完成即可{'\n'}
                  • 日常任务：每天自动生成，培养良好习惯，显示当天剩余时间{'\n'}
                  • 时间单位：支持分钟、小时、天、周、月、年，也可使用口语化表达如"半年"、"一个月"
                </Text>
              </View>

              <View className="flex flex-col space-y-2">
                <Text className="text-lg font-bold text-primary">💰 金币系统</Text>
                <Text className="text-base text-foreground leading-relaxed">{"• 完成任务：获得100%设定奖励 • 超时完成：获得70%设定奖励 • 超时放弃：扣除30%设定奖励\n• 未超时放弃：不扣除金币"}</Text>
              </View>

              <View className="flex flex-col space-y-2">
                <Text className="text-lg font-bold text-primary">🎁 奖励兑换</Text>
                <Text className="text-base text-foreground leading-relaxed">{"• 在商店中查看可兑换奖励\n• 使用金币兑换心仪的奖励\n• 可自定义添加奖励项目\n• 支持设置奖励图标"}</Text>
              </View>

              <View className="flex flex-col space-y-2">
                <Text className="text-lg font-bold text-primary">📊 任务记录</Text>
                <Text className="text-base text-foreground leading-relaxed">
                  • 查看所有已完成和已放弃的任务{'\n'}
                  • 按类型和难度筛选记录{'\n'}
                  • 日常任务以日历形式展示{'\n'}
                  • 点击日期查看当天任务详情
                </Text>
              </View>

              <View className="bg-primary/10 rounded-xl p-4 border border-primary mt-4">
                <Text className="text-base font-bold text-primary mb-2">🎉 欢迎使用冒险者委托板</Text>
                <Text className="text-sm text-foreground leading-relaxed">
                  通过完成任务获得金币，兑换心仪的奖励，让每一天都充满动力！
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
