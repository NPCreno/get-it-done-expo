import { useEffect, useState } from "react";

/** True once `busy` has lasted longer than `afterMs`. */
export function useSlowFlag(busy: boolean, afterMs = 4000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), afterMs);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [busy, afterMs]);
  return busy && slow;
}
