import { useLocalSearchParams } from "expo-router";
import { TaskEditor } from "@/components/task/TaskEditor";

/** + button. `projectId` preselects a board, `repeat` starts as a daily repeat. */
export default function NewTaskSheet() {
  const params = useLocalSearchParams<{ projectId?: string; repeat?: string }>();
  return <TaskEditor projectId={params.projectId || undefined} repeat={params.repeat ? "Day" : undefined} />;
}
