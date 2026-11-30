"use client";

import React, { useEffect, useState } from "react";

interface CountdownTimerProps {
  targetTime: string;
  serverTime?: string;
  onExpire?: () => void;
  size?: "sm" | "md";
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  targetTime,
  serverTime,
  onExpire,
  size = "md",
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    const targetMs = new Date(targetTime).getTime();
    const baseNow = serverTime ? new Date(serverTime).getTime() : Date.now();
    return Math.max(0, targetMs - baseNow);
  });

  useEffect(() => {
    const targetMs = new Date(targetTime).getTime();
    const serverOffset = serverTime
      ? new Date(serverTime).getTime() - Date.now()
      : 0;

    let expiredFired = false;
    const tick = () => {
      const now = Date.now() + serverOffset;
      const diff = Math.max(0, targetMs - now);
      setRemainingMs(diff);
      if (diff === 0 && !expiredFired) {
        expiredFired = true;
        onExpire?.();
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetTime, serverTime, onExpire]);

  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  const boxClass =
    size === "sm"
      ? "px-1.5 py-0.5 text-xs min-w-[24px]"
      : "px-2 py-1 text-sm min-w-[30px]";

  return (
    <div className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
      <span
        className={`${boxClass} rounded-md bg-neutral-900 text-white text-center shadow-xs`}
      >
        {pad(hours)}
      </span>
      <span className="text-neutral-900 font-bold">:</span>
      <span
        className={`${boxClass} rounded-md bg-neutral-900 text-white text-center shadow-xs`}
      >
        {pad(minutes)}
      </span>
      <span className="text-neutral-900 font-bold">:</span>
      <span
        className={`${boxClass} rounded-md bg-neutral-900 text-white text-center shadow-xs`}
      >
        {pad(seconds)}
      </span>
    </div>
  );
};
