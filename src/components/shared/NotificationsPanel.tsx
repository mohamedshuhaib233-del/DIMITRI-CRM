'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDateIST } from '@/lib/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface NotifItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPanel() {
  const [items, setItems] = useState<NotifItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications');
      const json = await res.json();
      if (json.ok) {
        setItems(json.data.items);
        setUnread(json.data.unreadCount);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id?: string) => {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    load();
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">Notifications</h2>
          <p className="text-xs text-ink-secondary">{unread} unread notifications</p>
        </div>
        {unread > 0 && (
          <button type="button" onClick={() => markRead()} className="dd-btn-secondary text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All as Read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="System alerts for fees, attendance, salaries, and registrations will appear here."
        />
      ) : (
        <div className="dd-card divide-y divide-border-olive overflow-hidden">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-white' : 'bg-cream-off'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-olive shrink-0" />}
                  <h4 className="text-sm font-semibold text-ink">{n.title}</h4>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-olive-light text-olive">
                    {n.type.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{n.message}</p>
                <p className="text-[11px] text-ink-secondary/80 mt-1.5">{formatDateIST(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="dd-btn-ghost text-xs shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
