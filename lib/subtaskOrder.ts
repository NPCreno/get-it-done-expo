import AsyncStorage from "@react-native-async-storage/async-storage";

/*
 * The API has no order for subtasks, so a dragged order is kept on this
 * device, per task. Newest tasks last; the oldest entries are dropped.
 */
const KEY = "gid.subtaskOrder.v1";
const KEEP = 200;

async function read(): Promise<[string, string[]][]> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]") as unknown;
    return Array.isArray(raw) ? (raw as [string, string[]][]) : [];
  } catch {
    return [];
  }
}

export async function loadSubtaskOrder(taskId: string): Promise<string[]> {
  return (await read()).find(([id]) => id === taskId)?.[1] ?? [];
}

/** Never throws: losing an order is not worth failing a save. */
export async function saveSubtaskOrder(taskId: string, order: string[]): Promise<void> {
  const rows = (await read()).filter(([id]) => id !== taskId);
  if (order.length > 1) rows.push([taskId, order]);
  await AsyncStorage.setItem(KEY, JSON.stringify(rows.slice(-KEEP))).catch(() => undefined);
}
