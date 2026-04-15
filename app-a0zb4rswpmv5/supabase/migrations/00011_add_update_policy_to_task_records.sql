CREATE POLICY "用户可以更新自己的任务记录" ON "public"."task_records"
AS PERMISSIVE FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);