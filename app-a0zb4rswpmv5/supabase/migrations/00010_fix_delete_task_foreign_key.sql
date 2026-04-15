ALTER TABLE task_records
DROP CONSTRAINT task_records_task_id_fkey,
ADD CONSTRAINT task_records_task_id_fkey
FOREIGN KEY (task_id)
REFERENCES tasks(id)
ON DELETE SET NULL;