import {createContext, useContext, useState, useCallback, useEffect, type ReactNode} from 'react'
import Taro from '@tarojs/taro'
import {View} from '@tarojs/components'

type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

const STORAGE_KEY_THEME = 'app_theme'

export function ThemeProvider({children}: {children: ReactNode}) {
  const [theme, setTheme] = useState<Theme>('light')
  const [mounted, setMounted] = useState(false)

  const applyThemeToH5 = useCallback((newTheme: Theme) => {
    // 仅在 H5 环境下操作 document
    if (Taro.getEnv() === Taro.ENV_TYPE.WEB) {
      try {
        if (typeof document !== 'undefined') {
          const root = document.documentElement
          if (newTheme === 'dark') {
            root.classList.add('dark-theme')
          } else {
            root.classList.remove('dark-theme')
          }
        }
      } catch (error) {
        console.error('Failed to apply theme to document:', error)
      }
    }
  }, [])

  const updateNavigationBar = useCallback((newTheme: Theme) => {
    // 同步更新导航栏颜色
    if (newTheme === 'dark') {
      Taro.setNavigationBarColor({
        backgroundColor: '#1a1d21', // 暗色背景
        frontColor: '#ffffff',
        animation: {duration: 300, timingFunc: 'easeIn'}
      }).catch(() => {})

      // 同步更新 TabBar 颜色
      Taro.setTabBarStyle({
        color: '#8B8B8B', // 未选中颜色
        selectedColor: '#D97706', // 选中颜色
        backgroundColor: '#1a1d21', // 背景色
        borderStyle: 'black'
      }).catch(() => {})
    } else {
      Taro.setNavigationBarColor({
        backgroundColor: '#D97706', // 主题色背景
        frontColor: '#ffffff',
        animation: {duration: 300, timingFunc: 'easeIn'}
      }).catch(() => {})

      // 同步更新 TabBar 颜色
      Taro.setTabBarStyle({
        color: '#8B7355',
        selectedColor: '#D97706',
        backgroundColor: '#FAF5F0',
        borderStyle: 'white'
      }).catch(() => {})
    }
  }, [])

  // 初始化主题
  useEffect(() => {
    setMounted(true)
    try {
      const savedTheme = Taro.getStorageSync(STORAGE_KEY_THEME) as Theme
      if (savedTheme && (savedTheme === 'light' || savedTheme === 'dark')) {
        setTheme(savedTheme)
        applyThemeToH5(savedTheme)
        updateNavigationBar(savedTheme)
      } else {
        applyThemeToH5('light')
        updateNavigationBar('light')
      }
    } catch (error) {
      console.error('Failed to load theme:', error)
      applyThemeToH5('light')
      updateNavigationBar('light')
    }
  }, [applyThemeToH5, updateNavigationBar])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const newTheme = prev === 'light' ? 'dark' : 'light'
      try {
        Taro.setStorageSync(STORAGE_KEY_THEME, newTheme)
        applyThemeToH5(newTheme)
        updateNavigationBar(newTheme)
        Taro.showToast({
          title: newTheme === 'dark' ? '已开启夜间模式' : '已回到日间模式',
          icon: 'none',
          duration: 1500
        })
      } catch (error) {
        console.error('Failed to save theme:', error)
      }
      return newTheme
    })
  }, [applyThemeToH5, updateNavigationBar])

  return (
    <ThemeContext.Provider value={{theme, toggleTheme}}>
      <View className={theme === 'dark' ? 'dark-theme min-h-screen bg-background text-foreground' : 'min-h-screen bg-background text-foreground'}>
        {children}
      </View>
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return context
}
