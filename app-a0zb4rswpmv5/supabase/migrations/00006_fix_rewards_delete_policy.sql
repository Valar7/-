-- 为所有认证用户添加更新奖励项目的权限
DROP POLICY IF EXISTS "所有认证用户可以更新商品" ON rewards;
CREATE POLICY "所有认证用户可以更新商品" 
ON rewards 
FOR UPDATE 
TO authenticated 
USING (true)
WITH CHECK (true);

-- 如果后续需要真正的 DELETE 权限，也顺便加上
DROP POLICY IF EXISTS "所有认证用户可以删除商品" ON rewards;
CREATE POLICY "所有认证用户可以删除商品" 
ON rewards 
FOR DELETE 
TO authenticated 
USING (true);
