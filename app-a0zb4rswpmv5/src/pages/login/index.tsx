import {View, Text, Input, Button} from '@tarojs/components'
import {useState} from 'react'
import Taro, {getEnv} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {STORAGE_KEY_REDIRECT_PATH} from '@/components/RouteGuard'

export default function Login() {
  const {signInWithUsername, signUpWithUsername, signInWithWechat} = useAuth()
  const [isLogin, setIsLogin] = useState(true)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (!username.trim() || !password.trim()) {
      Taro.showToast({title: '请输入用户名和密码', icon: 'none'})
      return
    }

    if (!isLogin && !agreed) {
      Taro.showToast({title: '请先同意用户协议和隐私政策', icon: 'none'})
      return
    }

    setLoading(true)
    try {
      const {error} = isLogin
        ? await signInWithUsername(username, password)
        : await signUpWithUsername(username, password)

      if (error) {
        Taro.showToast({title: error.message, icon: 'none'})
        return
      }

      Taro.showToast({title: isLogin ? '登录成功' : '注册成功', icon: 'success'})

      const redirectPath = Taro.getStorageSync(STORAGE_KEY_REDIRECT_PATH)
      if (redirectPath) {
        Taro.removeStorageSync(STORAGE_KEY_REDIRECT_PATH)
        const tabBarPages = ['/pages/tasks/index', '/pages/shop/index', '/pages/records/index']
        if (tabBarPages.some((path) => redirectPath.includes(path))) {
          Taro.switchTab({url: redirectPath})
        } else {
          Taro.navigateTo({url: redirectPath})
        }
      } else {
        Taro.switchTab({url: '/pages/tasks/index'})
      }
    } catch (error) {
      Taro.showToast({title: '操作失败', icon: 'none'})
    } finally {
      setLoading(false)
    }
  }

  const handleWechatLogin = async () => {
    if (!agreed) {
      Taro.showToast({title: '请先同意用户协议和隐私政策', icon: 'none'})
      return
    }

    setLoading(true)
    try {
      const {error} = await signInWithWechat()
      if (error) {
        Taro.showToast({title: error.message, icon: 'none'})
        return
      }

      Taro.showToast({title: '登录成功', icon: 'success'})

      const redirectPath = Taro.getStorageSync(STORAGE_KEY_REDIRECT_PATH)
      if (redirectPath) {
        Taro.removeStorageSync(STORAGE_KEY_REDIRECT_PATH)
        const tabBarPages = ['/pages/tasks/index', '/pages/shop/index', '/pages/records/index']
        if (tabBarPages.some((path) => redirectPath.includes(path))) {
          Taro.switchTab({url: redirectPath})
        } else {
          Taro.navigateTo({url: redirectPath})
        }
      } else {
        Taro.switchTab({url: '/pages/tasks/index'})
      }
    } catch (error) {
      Taro.showToast({title: '微信登录失败', icon: 'none'})
    } finally {
      setLoading(false)
    }
  }

  const isWeApp = getEnv() === 'WEAPP'

  return (
    <View className="min-h-screen bg-gradient-background flex items-center justify-center px-6">
      <View className="w-full max-w-md">
        <View className="flex flex-col items-center mb-10">
          <View className="w-16 h-16 bg-gradient-primary rounded-2xl flex items-center justify-center mb-5">
            <View className="i-mdi-clipboard-text text-5xl text-primary-foreground" />
          </View>
          <Text className="text-4xl font-bold text-primary mb-2">冒险者委托板</Text>
          <Text className="text-base text-muted-foreground">开启你的冒险之旅</Text>
        </View>

        <View className="bg-gradient-card rounded-2xl p-6 mb-5" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-row items-center justify-center mb-6">
            <Button
              className={`flex-1 text-base font-bold rounded-xl mr-2 ${
                isLogin ? 'bg-gradient-primary text-primary-foreground' : 'bg-card text-foreground border border-border'
              }`}
              onClick={() => setIsLogin(true)}>
              <View className="py-2">
                <Text>登录</Text>
              </View>
            </Button>
            <Button
              className={`flex-1 text-base font-bold rounded-xl ml-2 ${
                !isLogin ? 'bg-gradient-primary text-primary-foreground' : 'bg-card text-foreground border border-border'
              }`}
              onClick={() => setIsLogin(false)}>
              <View className="py-2">
                <Text>注册</Text>
              </View>
            </Button>
          </View>

          <View className="flex flex-col space-y-4 mb-5">
            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">用户名</Text>
              <View className="bg-input rounded-xl border border-border px-3 py-3">
                <Input
                  className="w-full text-foreground text-base"
                  placeholder="请输入用户名"
                  value={username}
                  onInput={(e) => setUsername(e.detail.value)}
                />
              </View>
            </View>

            <View className="flex flex-col space-y-2">
              <Text className="text-base text-foreground font-medium">密码</Text>
              <View className="bg-input rounded-xl border border-border px-3 py-3">
                <Input
                  className="w-full text-foreground text-base"
                  password
                  placeholder="请输入密码"
                  value={password}
                  onInput={(e) => setPassword(e.detail.value)}
                />
              </View>
            </View>
          </View>

          <View className="flex flex-row items-center mb-5" onClick={() => setAgreed(!agreed)}>
            <View
              className={`w-5 h-5 rounded border-2 flex items-center justify-center mr-2 ${
                agreed ? 'bg-primary border-primary' : 'bg-card border-border'
              }`}>
              {agreed && <View className="i-mdi-check text-primary-foreground text-base" />}
            </View>
            <Text className="text-sm text-muted-foreground">我已阅读并同意《用户协议》和《隐私政策》</Text>
          </View>

          <Button
            className="w-full bg-gradient-primary text-primary-foreground text-base font-bold rounded-xl mb-3"
            onClick={handleSubmit}
            disabled={loading}>
            <View className="py-3">
              <Text>{loading ? '处理中...' : isLogin ? '登录' : '注册'}</Text>
            </View>
          </Button>

          {isWeApp && (
            <Button
              className="w-full bg-gradient-secondary text-secondary-foreground text-base font-bold rounded-xl"
              onClick={handleWechatLogin}
              disabled={loading}>
              <View className="flex flex-row items-center justify-center py-3">
                <View className="i-mdi-wechat text-xl mr-2" />
                <Text>微信登录</Text>
              </View>
            </Button>
          )}
        </View>
      </View>
    </View>
  )
}
