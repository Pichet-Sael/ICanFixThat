import { useEffect, useRef } from 'react';

// หน่วงเวลาการรีเฟรชอัตโนมัติ 30 วินาที (30000ms)
export function useAutoRefresh(callback: () => void, intervalMs: number = 30000) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (import.meta.env.DEV) return;

    const tick = () => {
      if (document.hidden) return;
      savedCallback.current();
    };

    const timer = setInterval(tick, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
}
