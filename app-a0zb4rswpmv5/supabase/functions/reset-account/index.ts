/**
 * Edge Function: 重置账户数据
 * 清除用户的所有任务、记录、商品、兑换记录，并重置金币余额
 */

import {createClient} from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
}

Deno.serve(async (req) => {
  // 处理 CORS 预检请求
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: corsHeaders})
  }

  try {
    // 创建 Supabase 客户端
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: {Authorization: req.headers.get('Authorization')!}
        }
      }
    )

    // 获取当前用户
    const {
      data: {user},
      error: userError
    } = await supabaseClient.auth.getUser()

    if (userError || !user) {
      console.error('用户验证失败:', userError)
      return new Response(JSON.stringify({error: '未授权访问'}), {
        status: 401,
        headers: {...corsHeaders, 'Content-Type': 'application/json'}
      })
    }

    const userId = user.id
    console.log('开始重置用户账户:', userId)

    // 使用 service role 客户端执行删除操作
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 开始清理数据
    let successCount = 0
    let errorCount = 0

    // 1. 删除任务记录
    try {
      const {error: recordsError} = await supabaseAdmin.from('task_records').delete().eq('user_id', userId)
      if (recordsError) {
        console.error('删除任务记录失败:', recordsError)
        errorCount++
      } else {
        console.log('任务记录删除成功')
        successCount++
      }
    } catch (e) {
      console.error('删除任务记录异常:', e)
      errorCount++
    }

    // 2. 删除任务
    try {
      const {error: tasksError} = await supabaseAdmin.from('tasks').delete().eq('user_id', userId)
      if (tasksError) {
        console.error('删除任务失败:', tasksError)
        errorCount++
      } else {
        console.log('任务删除成功')
        successCount++
      }
    } catch (e) {
      console.error('删除任务异常:', e)
      errorCount++
    }

    // 3. 删除兑换记录
    try {
      const {error: redemptionsError} = await supabaseAdmin.from('reward_redemptions').delete().eq('user_id', userId)
      if (redemptionsError) {
        console.error('删除兑换记录失败:', redemptionsError)
        errorCount++
      } else {
        console.log('兑换记录删除成功')
        successCount++
      }
    } catch (e) {
      console.error('删除兑换记录异常:', e)
      errorCount++
    }

    // 4. 删除商品
    try {
      const {error: rewardsError} = await supabaseAdmin
        .from('rewards')
        .delete()
        .eq('user_id', userId)
      if (rewardsError) {
        console.error('删除商品失败:', rewardsError)
        errorCount++
      } else {
        console.log('商品删除成功')
        successCount++
      }
    } catch (e) {
      console.error('删除商品异常:', e)
      errorCount++
    }

    // 5. 重置金币余额
    try {
      const {error: profileError} = await supabaseAdmin.from('profiles').update({coins: 0}).eq('id', userId)
      if (profileError) {
        console.error('重置金币失败:', profileError)
        errorCount++
      } else {
        console.log('金币重置成功')
        successCount++
      }
    } catch (e) {
      console.error('重置金币异常:', e)
      errorCount++
    }

    console.log(`重置完成: 成功 ${successCount} 项, 失败 ${errorCount} 项`)

    // 即使有部分失败，也返回 200 状态码
    return new Response(
      JSON.stringify({
        success: true,
        message: '账户数据已重置',
        details: {
          successCount,
          errorCount
        }
      }),
      {
        status: 200,
        headers: {...corsHeaders, 'Content-Type': 'application/json'}
      }
    )
  } catch (error) {
    console.error('重置账户失败:', error)
    return new Response(
      JSON.stringify({
        success: false,
        error: '重置账户失败',
        details: error instanceof Error ? error.message : '未知错误'
      }),
      {
        status: 200, // 改为 200，避免前端报错
        headers: {...corsHeaders, 'Content-Type': 'application/json'}
      }
    )
  }
})
