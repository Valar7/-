import {View, Text, ScrollView, Button, Input} from '@tarojs/components'
import {useState, useCallback} from 'react'
import Taro, {useDidShow, useDidHide} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useTheme} from '@/contexts/ThemeContext'
import {rewardApi} from '@/db/api'
import type {Reward} from '@/db/types'
import {withRouteGuard} from '@/components/RouteGuard'

function Shop() {
  const {user, profile, refreshProfile} = useAuth()
  const {toggleTheme} = useTheme()
  const [rewards, setRewards] = useState<Reward[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [newProductTitle, setNewProductTitle] = useState('')
  const [newProductCost, setNewProductCost] = useState('')
  const [newProductIcon, setNewProductIcon] = useState('🎁')

  const handleHelp = () => {
    Taro.navigateTo({url: '/pages/help/index'})
  }

  const handleThemeToggle = () => {
    toggleTheme()
  }

  const loadRewards = useCallback(async () => {
    if (!user) return
    try {
      setLoading(true)
      const data = await rewardApi.getRewards(user.id)
      setRewards(data)
    } catch (error) {
      Taro.showToast({title: '加载商品失败', icon: 'none'})
    } finally {
      setLoading(false)
    }
  }, [user])

  useDidShow(() => {
    loadRewards()
    refreshProfile()
  })

  useDidHide(() => {
    // 页面隐藏时关闭弹窗
    if (showAddDialog) {
      setShowAddDialog(false)
    }
  })

  const handleRedeem = async (product: Reward) => {
    if (!user || !profile) return

    if (profile.coins < product.cost) {
      Taro.showToast({title: '金币不足', icon: 'none'})
      return
    }

    Taro.showModal({
      title: '兑换商品',
      content: `确认兑换"${product.title}"吗？\n需要消耗${product.cost}金币`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await rewardApi.redeemReward(user.id, product.id)
            Taro.showToast({title: '兑换成功', icon: 'success'})
            await refreshProfile()
          } catch (error) {
            Taro.showToast({title: '兑换失败', icon: 'none'})
          }
        }
      }
    })
  }

  const handleAddProduct = () => {
    setNewProductTitle('')
    setNewProductCost('')
    setNewProductIcon('🎁')
    setShowAddDialog(true)
  }

  const handleSaveNewProduct = async () => {
    if (!newProductTitle.trim()) {
      Taro.showToast({title: '请输入商品名称', icon: 'none'})
      return
    }

    const cost = Number.parseInt(newProductCost)
    if (!newProductCost || Number.isNaN(cost) || cost <= 0) {
      Taro.showToast({title: '请输入有效的金币数量', icon: 'none'})
      return
    }

    try {
      if (!user) return
      await rewardApi.createReward(user.id, {
        title: newProductTitle.trim(),
        cost,
        icon: newProductIcon.trim() || '🎁'
      })
      Taro.showToast({title: '添加成功', icon: 'success'})
      setShowAddDialog(false)
      await loadRewards()
    } catch (error) {
      Taro.showToast({title: '添加失败', icon: 'none'})
    }
  }

  const handleDeleteProduct = (product: Reward) => {
    Taro.showModal({
      title: '删除商品',
      content: `确认删除"${product.title}"吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await rewardApi.deleteReward(product.id)
            Taro.showToast({title: '删除成功', icon: 'success'})
            await loadRewards()
          } catch (error) {
            Taro.showToast({title: '删除失败', icon: 'none'})
          }
        }
      }
    })
  }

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
            <View className="i-mdi-store text-4xl text-primary mr-2" />
            <Text className="text-3xl font-bold text-foreground">商店</Text>
          </View>
          <Text className="text-base text-muted-foreground">用辛苦赚来的金币兑换心仪的商品吧！</Text>
        </View>
      </View>
      <View className="px-4">
        <View className="bg-gradient-card rounded-2xl p-5 mb-4 flex flex-row items-center justify-between" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-col space-y-1">
            <Text className="text-base text-muted-foreground">我的金币</Text>
            <View className="flex flex-row items-center">
              <View className="i-mdi-coin text-4xl text-primary mr-2" />
              <Text className="text-4xl font-bold text-primary">{profile?.coins || 0}</Text>
            </View>
          </View>
          <View className="i-mdi-star-four-points text-5xl text-primary" />
        </View>

        <View className="bg-gradient-card rounded-2xl mb-4" style={{boxShadow: 'var(--shadow-card)'}}>
          <View className="flex flex-row items-center justify-between p-5 pb-3">
            <View className="flex flex-col space-y-1 flex-1 mr-3">
              <Text className="text-xl font-bold text-foreground">可兑换商品</Text>
              <Text className="text-sm text-muted-foreground">选择你喜欢的商品进行兑换</Text>
            </View>
            <Button
              className="bg-gradient-primary text-primary-foreground text-lg font-bold rounded-xl shadow-lg flex-shrink-0"
              onClick={handleAddProduct}>
              <View className="flex flex-row items-center py-3 px-5">
                <View className="i-mdi-plus text-2xl mr-2" />
                <Text>添加商品</Text>
              </View>
            </Button>
          </View>

          <View className="px-5 pb-5">
            {loading ? (
            <View className="flex flex-col items-center py-10">
              <View className="i-mdi-loading animate-spin text-5xl text-primary mb-3" />
              <Text className="text-base text-muted-foreground">加载中...</Text>
            </View>
          ) : rewards.length === 0 ? (
            <View className="flex flex-col items-center py-10">
              <View className="i-mdi-gift-outline text-6xl text-muted-foreground mb-3" />
              <Text className="text-xl font-semibold text-foreground mb-2">暂无商品</Text>
              <Text className="text-base text-muted-foreground">点击"添加商品"创建新商品</Text>
            </View>
          ) : (
            <View className="w-full">
              <View className="grid grid-cols-3 gap-3">
                {rewards.map((product) => (
                  <View
                    key={product.id}
                    className="bg-card rounded-xl p-3 border border-border flex flex-col items-center relative">
                    <View className="absolute top-1 right-1">
                      <View
                        className="w-5 h-5 bg-muted/50 rounded-full flex items-center justify-center hover:bg-destructive/80"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteProduct(product)
                        }}>
                        <View className="i-mdi-close text-[10px] text-muted-foreground hover:text-white" />
                      </View>
                    </View>
                    <Text className="text-5xl mb-2 mt-4" onClick={() => handleRedeem(product)}>{product.icon || '🎁'}</Text>
                    <Text className="text-sm font-medium text-foreground mb-1 text-center">{product.title}</Text>
                    <View className="flex flex-row items-center">
                      <View className="i-mdi-coin text-lg text-primary mr-1" />
                      <Text className="text-base font-bold text-primary">{product.cost}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
          </View>
        </View>
      </View>
      {showAddDialog && (
        <View className="fixed inset-0 bg-black/50 flex flex-col items-center justify-center z-50 p-4" onClick={() => setShowAddDialog(false)}>
          <View className="bg-gradient-card rounded-2xl w-full max-w-md flex flex-col overflow-hidden" style={{maxHeight: '80vh'}} onClick={(e) => e.stopPropagation()}>
            <View className="p-6 border-b border-border flex flex-row items-center justify-between">
              <Text className="text-xl font-bold text-foreground">添加新商品</Text>
              <View className="i-mdi-close text-2xl text-muted-foreground" onClick={() => setShowAddDialog(false)} />
            </View>

            <View className="flex-1 overflow-y-auto p-6">
              <View className="flex flex-col space-y-4">
                <View className="flex flex-col space-y-2">
                  <Text className="text-base text-foreground font-medium">商品图标</Text>
                  <View className="bg-input rounded-xl border border-border px-3 py-3 flex flex-row items-center">
                    <Input
                      className="flex-1 text-foreground text-base"
                      placeholder="输入图标，如🎁"
                      value={newProductIcon}
                      onInput={(e) => setNewProductIcon(e.detail.value)}
                    />
                    {newProductIcon && (
                      <View className="i-mdi-close-circle text-xl text-muted-foreground ml-2" onClick={() => setNewProductIcon('')} />
                    )}
                  </View>
                  <Text className="text-sm text-muted-foreground">可输入任意符号，留空默认为礼物盒</Text>
                </View>

                <View className="flex flex-col space-y-2">
                  <Text className="text-base text-foreground font-medium">商品名称</Text>
                  <View className="bg-input rounded-xl border border-border px-3 py-3">
                    <Input
                      className="w-full text-foreground text-base"
                      placeholder="请输入商品名称"
                      value={newProductTitle}
                      onInput={(e) => setNewProductTitle(e.detail.value)}
                    />
                  </View>
                </View>

                <View className="flex flex-col space-y-2">
                  <Text className="text-base text-foreground font-medium">所需金币</Text>
                  <View className="bg-input rounded-xl border border-border px-3 py-3">
                    <Input
                      className="w-full text-foreground text-base"
                      type="number"
                      placeholder="请输入金币数量"
                      value={newProductCost}
                      onInput={(e) => setNewProductCost(e.detail.value)}
                    />
                  </View>
                </View>
              </View>
            </View>

            <View className="p-6 border-t border-border bg-card">
              <View className="flex flex-row items-center gap-3">
                <Button
                  className="flex-1 bg-card text-foreground border border-border text-base rounded-xl"
                  onClick={() => setShowAddDialog(false)}>
                  <View className="py-3">
                    <Text>取消</Text>
                  </View>
                </Button>
                <Button
                  className="flex-1 bg-gradient-primary text-primary-foreground text-base font-bold rounded-xl"
                  onClick={handleSaveNewProduct}>
                  <View className="py-3">
                    <Text>保存</Text>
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

export default withRouteGuard(Shop)
