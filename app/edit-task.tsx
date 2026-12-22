import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { TaskEditor, type Editing } from "@/components/task/TaskEditor";
import { findCachedTask, useUserId } from "@/lib/queries";
import { repeatBadge } from "@/lib/repeating";
import { loadSubtaskOrder } from "@/lib/subtaskOrder";
import { draftFromTask } from "@/lib/taskDraft";

/** Tapping a task. The row is already loaded; only this device's subtask order is read first. */
export default function EditTaskSheet() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const client = useQueryClient();
  const uid = useUserId();
  const [editing, setEditing] = useState<Editing | null>(null);
  useEffect(() => {
    let live = true;
    void loadSubtaskOrder(taskId).then((order) => {
      if (!live) return;
      const task = findCachedTask(client, uid, taskId);
      if (!task) return router.back();
      setEditing({
        task,
        draft: draftFromTask(task, order),
        templateId: task.repeat?.template_id ?? task.template_id ?? undefined,
        repeatLabel: task.repeat ? repeatBadge(task.repeat) : undefined,
      });
    });
    return () => {
      live = false;
    };
  }, [client, uid, taskId]);
  return editing ? <TaskEditor editing={editing} /> : null;
}
