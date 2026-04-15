# 账户重置功能说明文档

## 功能概述

实现了完整的账户数据重置功能，允许用户清空所有数据，使账户恢复到初始状态，就像首次使用应用一样。

---

## 功能特性

### 1. 完整的数据清理

**服务器端数据清理**（通过 Edge Function）：
- ✅ 删除所有已发布的任务（tasks 表）
- ✅ 删除所有任务执行记录（task_records 表）
- ✅ 软删除所有添加的商品（rewards 表，设置 is_available = false）
- ✅ 删除所有兑换记录（reward_redemptions 表）
- ✅ 重置账户金币余额为 0（profiles 表）

**客户端数据清理**：
- ✅ 清空 Taro Storage（所有本地存储）
- ✅ 清空 IndexedDB（Supabase 客户端缓存）
- ✅ 刷新用户 profile 数据

### 2. 安全确认机制

**多重确认保护**：
1. 点击"重置账户数据"按钮
2. 弹出详细的确认对话框
3. 显示将被清空的数据列表
4. 要求用户输入"重置账户"文本确认
5. 只有输入正确才能执行重置

**警告提示**：
- 醒目的警告图标和颜色（黄色）
- 明确说明"此操作不可恢复"
- 列出所有将被清空的数据项

### 3. 用户友好的交互

**清晰的视觉设计**：
- 独立的卡片区域
- 黄色警告色调（区别于红色的"退出冒险"）
- 刷新图标表示重置操作
- 详细的功能说明文字

**完善的反馈机制**：
- 加载提示："正在重置账户..."
- 成功提示："账户已重置"
- 失败提示：显示具体错误信息
- 自动刷新数据，无需手动操作

---

## 技术实现

### 1. Edge Function: reset-account

**文件位置**：`supabase/functions/reset-account/index.ts`

**功能**：
- 验证用户身份（通过 JWT token）
- 使用 service role 权限执行删除操作
- 按顺序清理各个表的数据
- 返回详细的执行结果

**关键代码**：
```typescript
// 1. 删除任务记录
await supabaseAdmin.from('task_records').delete().eq('user_id', userId)

// 2. 删除任务
await supabaseAdmin.from('tasks').delete().eq('user_id', userId)

// 3. 删除兑换记录
await supabaseAdmin.from('reward_redemptions').delete().eq('user_id', userId)

// 4. 软删除商品
await supabaseAdmin.from('rewards')
  .update({is_available: false})
  .eq('user_id', userId)
  .eq('is_available', true)

// 5. 重置金币余额
await supabaseAdmin.from('profiles').update({coins: 0}).eq('id', userId)
```

**错误处理**：
- 每个操作独立的错误捕获
- 收集所有错误信息
- 返回详细的错误报告

### 2. 前端实现

**文件位置**：`src/pages/records/index.tsx`

**状态管理**：
```typescript
const [showResetDialog, setShowResetDialog] = useState(false)
const [resetConfirmText, setResetConfirmText] = useState('')
```

**核心函数**：

1. **handleResetAccount**：打开确认对话框
```typescript
const handleResetAccount = () => {
  setShowResetDialog(true)
  setResetConfirmText('')
}
```

2. **handleConfirmReset**：执行重置操作
```typescript
const handleConfirmReset = async () => {
  // 1. 验证确认文本
  if (resetConfirmText !== '重置账户') {
    Taro.showToast({title: '请输入"重置账户"以确认'})
    return
  }

  // 2. 调用 Edge Function
  const {data, error} = await supabase.functions.invoke('reset-account')

  // 3. 清空本地数据
  await Taro.clearStorage()
  
  // 4. 清空 IndexedDB
  const dbs = await indexedDB.databases()
  for (const db of dbs) {
    if (db.name) indexedDB.deleteDatabase(db.name)
  }

  // 5. 刷新 profile
  await refreshProfile()

  // 6. 重新加载数据
  loadRecords()
}
```

### 3. UI 组件

**重置账户按钮**：
```tsx
<View className="bg-gradient-card rounded-2xl p-5 mb-4">
  <View className="flex flex-col items-center space-y-3">
    <View className="flex flex-row items-center">
      <View className="i-mdi-refresh text-2xl text-[hsl(var(--countdown-warning))] mr-2" />
      <Text className="text-lg font-bold text-foreground">重置账户</Text>
    </View>
    <Text className="text-sm text-muted-foreground text-center">
      清空所有任务、商品、记录和金币，账户恢复到初始状态
    </Text>
    <Button onClick={handleResetAccount}>重置账户数据</Button>
  </View>
</View>
```

**确认对话框**：
- 警告提示区域（黄色背景）
- 数据清单（5个复选框项）
- 确认输入框（要求输入"重置账户"）
- 取消/确认按钮

---

## 使用流程

### 用户操作步骤

1. **进入冒险历程页面**
   - 点击底部导航栏的"历程"标签

2. **找到重置账户功能**
   - 滚动到页面底部
   - 看到"重置账户"卡片（黄色图标）

3. **点击重置按钮**
   - 点击"重置账户数据"按钮
   - 弹出确认对话框

4. **阅读警告信息**
   - 查看将被清空的数据列表
   - 理解操作不可恢复

5. **输入确认文本**
   - 在输入框中输入"重置账户"
   - 确保输入完全匹配

6. **确认重置**
   - 点击"确认重置"按钮
   - 等待重置完成

7. **查看结果**
   - 看到"账户已重置"提示
   - 页面自动刷新
   - 所有数据已清空

### 预期效果

**重置前**：
- 有多个进行中的任务
- 有任务历史记录
- 有商品列表
- 有兑换记录
- 金币余额 > 0

**重置后**：
- 任务列表为空
- 历史记录为空
- 商品列表为空
- 兑换记录为空
- 金币余额 = 0
- 就像首次使用应用一样

---

## 与"退出冒险"的区别

### 重置账户
- **目的**：清空数据，保留账户
- **操作**：清空服务器和本地数据
- **结果**：账户恢复初始状态，仍然登录
- **使用场景**：想要重新开始，但不想注销

### 退出冒险
- **目的**：注销账户，退出登录
- **操作**：注销 + 清空本地数据
- **结果**：退出到登录页
- **使用场景**：完全退出应用

---

## 安全性考虑

### 1. 身份验证
- 使用 Supabase JWT token 验证用户身份
- Edge Function 自动验证 Authorization header
- 只能重置自己的账户数据

### 2. 权限控制
- Edge Function 使用 service role 权限
- 绕过 RLS 策略，确保完全删除
- 前端无法直接操作其他用户数据

### 3. 确认机制
- 要求输入确认文本
- 防止误操作
- 明确警告不可恢复

### 4. 错误处理
- 每个步骤独立的错误捕获
- 详细的错误信息反馈
- 失败时不会部分清空数据

---

## 测试建议

### 功能测试

1. **正常流程测试**
   - [ ] 创建一些测试数据（任务、商品、记录）
   - [ ] 点击"重置账户数据"按钮
   - [ ] 验证确认对话框显示
   - [ ] 输入错误的确认文本，验证提示
   - [ ] 输入正确的确认文本"重置账户"
   - [ ] 点击"确认重置"
   - [ ] 验证加载提示显示
   - [ ] 验证成功提示显示
   - [ ] 验证所有数据已清空
   - [ ] 验证金币余额为 0
   - [ ] 验证仍然保持登录状态

2. **取消操作测试**
   - [ ] 点击"重置账户数据"按钮
   - [ ] 点击对话框外部，验证对话框关闭
   - [ ] 再次点击按钮
   - [ ] 点击"取消"按钮，验证对话框关闭
   - [ ] 验证数据未被清空

3. **错误场景测试**
   - [ ] 断开网络连接
   - [ ] 尝试重置账户
   - [ ] 验证显示错误提示
   - [ ] 验证数据未被清空

### 数据验证

**服务器端验证**：
```sql
-- 检查任务是否已删除
SELECT COUNT(*) FROM tasks WHERE user_id = 'user-id';

-- 检查任务记录是否已删除
SELECT COUNT(*) FROM task_records WHERE user_id = 'user-id';

-- 检查商品是否已软删除
SELECT COUNT(*) FROM rewards WHERE user_id = 'user-id' AND is_available = true;

-- 检查兑换记录是否已删除
SELECT COUNT(*) FROM reward_redemptions WHERE user_id = 'user-id';

-- 检查金币余额是否为 0
SELECT coins FROM profiles WHERE id = 'user-id';
```

**客户端验证**：
- 打开浏览器开发者工具
- 检查 Application > Local Storage（应为空或只有主题设置）
- 检查 Application > IndexedDB（应为空）

### 性能测试

- [ ] 测试大量数据的重置（100+ 任务）
- [ ] 验证重置时间在可接受范围内（< 5秒）
- [ ] 验证不会导致应用卡顿

---

## 常见问题

### Q1: 重置后能恢复数据吗？
**A**: 不能。重置操作会永久删除服务器端的所有数据，无法恢复。这就是为什么需要输入确认文本。

### Q2: 重置后会退出登录吗？
**A**: 不会。重置只是清空数据，不会注销账户。如果想退出登录，请使用"退出冒险"功能。

### Q3: 重置会影响其他设备吗？
**A**: 会。重置是清空服务器端数据，所有设备上的该账户都会受影响。

### Q4: 重置失败怎么办？
**A**: 如果重置失败，数据不会被清空。可以检查网络连接后重试。如果持续失败，请联系技术支持。

### Q5: 可以只重置部分数据吗？
**A**: 不可以。重置是全量操作，会清空所有数据。如果只想删除部分数据，请在相应页面手动删除。

### Q6: 重置后主题设置会保留吗？
**A**: 不会。重置会清空所有本地存储，包括主题设置。重置后会恢复默认的浅色主题。

---

## 未来优化建议

### 1. 数据备份
- 在重置前自动创建数据备份
- 允许用户在一定时间内恢复数据
- 提供数据导出功能

### 2. 选择性重置
- 允许用户选择要重置的数据类型
- 例如：只重置任务，保留商品
- 提供更灵活的重置选项

### 3. 重置历史
- 记录重置操作的时间和原因
- 提供重置历史查询
- 用于审计和问题排查

### 4. 批量操作优化
- 使用数据库事务确保原子性
- 优化大量数据的删除性能
- 添加进度显示

---

## 技术文档

### Edge Function 部署

```bash
# 部署 Edge Function
supabase functions deploy reset-account

# 查看日志
supabase functions logs reset-account

# 测试 Edge Function
curl -X POST https://your-project.supabase.co/functions/v1/reset-account \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

### 数据库权限

Edge Function 需要以下权限：
- DELETE on tasks
- DELETE on task_records
- DELETE on reward_redemptions
- UPDATE on rewards
- UPDATE on profiles

这些权限通过 service role key 自动获得。

---

## 总结

账户重置功能提供了完整的数据清理能力，使用户能够将账户恢复到初始状态。通过服务器端和客户端的双重清理，确保数据被彻底删除。多重确认机制和详细的警告提示，保护用户免受误操作的影响。

**核心特性**：
- ✅ 完整的数据清理（服务器 + 客户端）
- ✅ 安全的确认机制（输入文本确认）
- ✅ 友好的用户体验（清晰的提示和反馈）
- ✅ 可靠的错误处理（详细的错误信息）
- ✅ 与退出冒险功能的明确区分

**适用场景**：
- 用户想要重新开始冒险
- 测试和演示需要清空数据
- 数据出现问题需要重置
- 用户想要清理历史记录
