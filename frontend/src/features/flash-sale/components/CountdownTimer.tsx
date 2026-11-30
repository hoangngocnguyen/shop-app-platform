"use client";

import React, { useEffect, useState } from "react";

type CountdownVariant = "light" | "primary" | "rose" | "rose-light";

interface CountdownTimerProps {
  targetTime: string;
  serverTime?: string;
  onExpire?: () => void;
  size?: "sm" | "md";
  /**
   * - "light": Nền trắng chữ xanh (dùng trên nền xanh đậm)
   * - "primary": Nền xanh chủ đạo chữ trắng (dùng trên nền sáng)
   * - "rose": Nền hồng/đỏ rose chữ trắng (dùng trên nền sáng)
   * - "rose-light": Nền trắng chữ hồng/đỏ rose (dùng trên banner Flash Sale đậm)
   */
  variant?: CountdownVariant;
}

const VARIANT_STYLES: Record<CountdownVariant, { box: string; colon: string }> = {
  light: {
    box: "bg-white text-primary shadow-2xs",
    colon: "text-primary-contrast/90",
  },
  primary: {
    box: "bg-primary text-primary-contrast shadow-2xs",
    colon: "text-primary",
  },
  rose: {
    box: "bg-rose-600 text-white shadow-2xs",
    colon: "text-rose-600",
  },
  "rose-light": {
    box: "bg-white text-rose-600 shadow-2xs",
    colon: "text-white/90",
  },
};

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  targetTime,
  serverTime,
  onExpire,
  size = "md",
  variant = "light",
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

  const sizeClass =
    size === "sm"
      ? "min-w-[24px] px-1.5 py-0.5 text-xs"
      : "min-w-[30px] px-2 py-1 text-sm";

  const themeClass = VARIANT_STYLES[variant];

  return (
    <div className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
      <span className={`${sizeClass} ${themeClass.box} rounded-md text-center`}>
        {pad(hours)}
      </span>
      <span className={`${themeClass.colon} font-bold`}>:</span>
      <span className={`${sizeClass} ${themeClass.box} rounded-md text-center`}>
        {pad(minutes)}
      </span>
      <span className={`${themeClass.colon} font-bold`}>:</span>
      <span className={`${sizeClass} ${themeClass.box} rounded-md text-center`}>
        {pad(seconds)}
      </span>
    </div>
  );
};