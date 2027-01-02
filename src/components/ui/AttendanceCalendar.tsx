'use client';

import React from 'react';
import { getMonthLabel } from '@/lib/constants';

interface AttendanceCalendarProps {
  year: number;
  month: number;
  records: Array<{ date: string; status: string }>;
  onMonthChange?: (year: number, month: number) => void;
}

export function AttendanceCalendar({ year, month, records, onMonthChange }: AttendanceCalendarProps) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const byDate = new Map(records.map((r) => [r.date, r.status]));

  const cells: Array<{ day: number | null; status?: string; dateStr?: string }> = [];
  for (let i = 0; i < firstDay; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, status: byDate.get(dateStr) ?? 'NOT_MARKED', dateStr });
  }

  const prev = () => {
    if (!onMonthChange) return;
    if (month === 1) onMonthChange(year - 1, 12);
    else onMonthChange(year, month - 1);
  };
  const next = () => {
    if (!onMonthChange) return;
    if (month === 12) onMonthChange(year + 1, 1);
    else onMonthChange(year, month + 1);
  };

  return (
    <div className="dd-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-olive">
          {getMonthLabel(month)} {year} Attendance Calendar
        </h4>
        {onMonthChange && (
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={prev} className="dd-btn-secondary py-1 px-2.5 text-xs">
              Prev
            </button>
            <button type="button" onClick={next} className="dd-btn-secondary py-1 px-2.5 text-xs">
              Next
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-ink-secondary mb-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell.day) return <div key={idx} className="h-10" />;
          let cls = 'bg-cream-off text-ink-secondary border-border-olive';
          let dot = '';
          if (cell.status === 'PRESENT') {
            cls = 'bg-emerald-50 text-status-success border-emerald-200 font-semibold';
            dot = 'P';
          } else if (cell.status === 'HALF_DAY') {
            cls = 'bg-olive-light text-olive border-olive-pale font-semibold';
            dot = 'HD';
          } else if (cell.status === 'LATE') {
            cls = 'bg-orange-50 text-orange-700 border-orange-200 font-semibold';
            dot = 'LT';
          } else if (cell.status === 'ABSENT') {
            cls = 'bg-red-50 text-status-error border-red-200 font-semibold';
            dot = 'A';
          } else if (cell.status === 'LEAVE') {
            cls = 'bg-amber-50 text-status-warning border-amber-200 font-semibold';
            dot = 'L';
          }
          return (
            <div
              key={cell.dateStr}
              title={`${cell.dateStr}: ${cell.status?.replace('_', ' ')}`}
              className={`h-10 rounded-lg border flex flex-col items-center justify-center text-xs transition-colors ${cls}`}
            >
              <span>{cell.day}</span>
              {dot && <span className="text-[9px] leading-none">{dot}</span>}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-status-success" /> Present</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-olive" /> Half Day</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-orange-600" /> Late</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-status-error" /> Absent</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-status-warning" /> Leave</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-border-olive" /> Not Marked</span>
      </div>
    </div>
  );
}
