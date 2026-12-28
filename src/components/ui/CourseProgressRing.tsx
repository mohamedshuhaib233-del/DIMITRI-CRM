'use client';

import React from 'react';

interface CourseProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  statusLabel?: string;
}

export function CourseProgressRing({
  percentage,
  size = 160,
  strokeWidth = 14,
  statusLabel,
}: CourseProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center rounded-full bg-cream p-3 border border-border-olive"
      style={{ width: size + 24, height: size + 24 }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#DCE1CF"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#455230"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-bold text-olive">{clamped}%</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary mt-0.5">
          {statusLabel ?? 'Completed'}
        </span>
      </div>
    </div>
  );
}
