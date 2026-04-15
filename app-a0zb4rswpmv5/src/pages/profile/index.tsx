import {View, Text, ScrollView, Button} from '@tarojs/components'
import Taro, {useDidShow, getEnv, useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {withRouteGuard} from '@/components/RouteGuard'

function Profile() {
  const {user, profile, signOut, refreshProfile} = useAuth()

  useDidShow(() => {
    refreshProfile()
  })

  useShareAppMessage(() => ({
    title: '冒险者委托板 - 开启你的冒险之旅'
  }))

  useShareTimeline(() => ({
    title: '冒险者委托板 - 开启你的冒险之旅'
  }))

  const handleLogout = () => {
    Taro.showModal({
      title: '退出登录',
      content: '确认退出登录吗？',
      success: async (res) => {
        if (res.confirm) {
          await signOut()
          Taro.showToast({title: '已退出登录', icon: 'success'})
          setTimeout(() => {
            Taro.reLaunch({url: '/pages/login/index'})
          }, 1500)
        }
      }
    })
  }

  const handleShare = () => {
    Taro.showToast({
      title: '分享功能仅在微信小程序中可用',
      icon: 'none',
      duration: 2000
    })
  }

  const isWeApp = getEnv() === 'WEAPP'

  return (
    <View className="min-h-screen bg-gradient-subtle">
      <ScrollView className="w-full" scrollY>
        <View className="px-4 py-6">
          <View className="bg-gradient-card rounded-2xl p-8 mb-6 flex flex-col items-center">
            <View className="i-mdi-account-circle text-8xl text-primary mb-4" />
            <Text className="text-3xl font-bold text-foreground mb-2">
              {profile?.username || '冒险者'}
            </Text>
            <Text className="text-xl text-muted-foreground">
              {profile?.role === 'admin' ? '管理员' : '普通用户'}
            </Text>
          </View>

          <View className="bg-gradient-card rounded-2xl p-6 mb-6">
            <View className="flex flex-row items-center justify-between mb-6">
              <View className="flex flex-col space-y-1">
                <Text className="text-xl text-muted-foreground">金币余额</Text>
                <View className="flex flex-row items-center">
                  <View className="i-mdi-coin text-4xl text-primary mr-2" />
                  <Text className="text-4xl font-bold text-primary">{profile?.coins || 0}</Text>
                </View>
              </View>
              <View className="i-mdi-treasure-chest text-6xl text-primary" />
            </View>

            <View className="pt-6 border-t border-border">
              <View className="flex flex-col space-y-4">
                <View className="flex flex-row items-center justify-between">
                  <View className="flex flex-row items-center">
                    <View className="i-mdi-email text-2xl text-muted-foreground mr-3" />
                    <Text className="text-xl text-foreground">邮箱</Text>
                  </View>
                  <Text className="text-xl text-muted-foreground">{profile?.email || '未设置'}</Text>
                </View>

                <View className="flex flex-row items-center justify-between">
                  <View className="flex flex-row items-center">
                    <View className="i-mdi-calendar text-2xl text-muted-foreground mr-3" />
                    <Text className="text-xl text-foreground">注册时间</Text>
                  </View>
                  <Text className="text-xl text-muted-foreground">
                    {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('zh-CN') : '-'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View className="flex flex-col space-y-4">
            <Button
              className="w-full bg-gradient-secondary text-secondary-foreground text-xl font-medium rounded-xl"
              {...(isWeApp ? {openType: 'share' as const} : {onClick: handleShare})}>
              <View className="flex flex-row items-center justify-center py-4">
                <View className="i-mdi-share-variant text-2xl mr-2" />
                <Text>分享应用</Text>
              </View>
            </Button>

            <Button
              className="w-full bg-destructive text-destructive-foreground text-xl font-medium rounded-xl"
              onClick={handleLogout}>
              <View className="flex flex-row items-center justify-center py-4">
                <View className="i-mdi-logout text-2xl mr-2" />
                <Text>退出登录</Text>
              </View>
            </Button>
          </View>

          <View className="mt-8 flex flex-col items-center">
            <Text className="text-lg text-muted-foreground">冒险者委托板计划系统</Text>
            <Text className="text-lg text-muted-foreground mt-2">© 2026 冒险者委托板</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

export default withRouteGuard(Profile)
