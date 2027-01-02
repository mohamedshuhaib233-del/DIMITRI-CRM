'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Settings,
  User as UserIcon,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Avatar } from '@/components/ui/Avatar';
import { ROLE_LABELS, STAFF_CATEGORY_LABELS, type StaffCategory, type UserRole } from '@/lib/constants';
import { saveRememberedAccount } from '@/lib/saved-account';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
}

export interface ClientUser {
  id: string;
  role: UserRole;
  fullName: string;
  registerNumber: string | null;
  phone: string | null;
  email: string | null;
  branchId: string | null;
  branchName: string | null;
  photoFileId: string | null;
  staffCategory: string | null;
  permissions: string[];
}

interface AppShellProps {
  user: ClientUser;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  title?: string;
  children: React.ReactNode;
}

export function AppShell({
  user,
  navItems,
  activeTab,
  onSelectTab,
  title,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifs, setNotifs] = useState<Array<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }>>([]);
  const [tabHistory, setTabHistory] = useState<string[]>([]);
  const prevTabRef = useRef<string>(activeTab);
  const goingBackRef = useRef(false);
  const onSelectTabRef = useRef(onSelectTab);
  onSelectTabRef.current = onSelectTab;

  // Read initial ?tab= query param on mount if present
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam && tabParam !== activeTab && navItems.some((item) => item.id === tabParam)) {
      goingBackRef.current = true;
      onSelectTabRef.current(tabParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync tab switches with local tab history and browser history (?tab=...)
  useEffect(() => {
    const prev = prevTabRef.current;
    if (prev !== activeTab) {
      if (goingBackRef.current) {
        goingBackRef.current = false;
      } else {
        setTabHistory((hist) => (hist[hist.length - 1] === prev ? hist : [...hist, prev]));
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          if (activeTab === 'dashboard') url.searchParams.delete('tab');
          else url.searchParams.set('tab', activeTab);
          window.history.pushState({ ddTab: activeTab }, '', url.toString());
        }
      }
      prevTabRef.current = activeTab;
    }
  }, [activeTab]);

  // Handle browser / phone Back button inside dashboards
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      const nextTab = params.get('tab') || 'dashboard';
      if (nextTab !== prevTabRef.current) {
        goingBackRef.current = true;
        setTabHistory((hist) => (hist.length > 0 ? hist.slice(0, -1) : []));
        onSelectTabRef.current(nextTab);
      }
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const nextTab = tabHistory[tabHistory.length - 1];
      setTabHistory((hist) => hist.slice(0, -1));
      goingBackRef.current = true;
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (nextTab === 'dashboard') url.searchParams.delete('tab');
        else url.searchParams.set('tab', nextTab);
        window.history.replaceState({ ddTab: nextTab }, '', url.toString());
      }
      onSelectTab(nextTab);
    } else if (activeTab !== 'dashboard') {
      goingBackRef.current = true;
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('tab');
        window.history.replaceState({ ddTab: 'dashboard' }, '', url.toString());
      }
      onSelectTab('dashboard');
    }
  };

  const activeNavLabel = navItems.find((item) => item.id === activeTab)?.label ?? 'Dashboard';
  const prevNavLabel =
    tabHistory.length > 0
      ? navItems.find((item) => item.id === tabHistory[tabHistory.length - 1])?.label ?? 'Back'
      : 'Dashboard';

  const fetchNotifs = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok) {
        setUnreadCount(json.data.unreadCount);
        setNotifs(json.data.items.slice(0, 8));
      }
    } catch {
      // ignore background poll error
    }
  };

  useEffect(() => {
    saveRememberedAccount(user);
  }, [user]);

  useEffect(() => {
    fetchNotifs();
    const timer = setInterval(fetchNotifs, 30000);
    return () => clearInterval(timer);
  }, []);

  const markAllRead = async () => {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
    fetchNotifs();
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const roleBadge =
    user.role === 'STAFF' && user.staffCategory
      ? `${STAFF_CATEGORY_LABELS[user.staffCategory as StaffCategory] ?? user.staffCategory} Staff`
      : ROLE_LABELS[user.role];

  const SidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-olive text-cream">
      <div className="flex items-center justify-between px-4 py-4 border-b border-olive-hover/60">
        {!collapsed || isMobile ? (
          <BrandLogo variant="light" size="sm" showSubtitle={false} />
        ) : (
          <div className="mx-auto font-serif font-bold text-lg text-cream">DD</div>
        )}
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-cream/80 hover:bg-olive-hover hover:text-cream transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-cream/80 hover:bg-olive-hover"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? 'bg-cream text-olive shadow-sm'
                  : 'text-cream/90 hover:bg-olive-hover hover:text-cream'
              } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && (
                <>
                  <span className="flex-1 text-left truncate">{item.label}</span>
                  {item.badge !== undefined && Number(item.badge) > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-olive text-cream' : 'bg-cream text-olive'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-2.5 border-t border-olive-hover/60">
        <button
          type="button"
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-cream/90 hover:bg-olive-hover hover:text-cream transition-colors ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-cream-off text-ink overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } sticky top-0 h-screen z-30`}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-ink/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-border-olive px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 sm:p-2 text-olive hover:bg-olive-light transition-colors shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
                <img
                  src="/images/dimitri-logo-olive.png"
                  alt="DIMITRI DESIGN SCHOOL"
                  className="h-5 sm:h-7 w-auto object-contain block shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-cream border border-border-olive px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-olive whitespace-nowrap">
                  <Building2 className="h-3 w-3 shrink-0" />
                  {user.branchName ? `${user.branchName} BRANCH` : 'ALL BRANCHES'}
                </span>
              </div>
              {title && <p className="text-[11px] sm:text-xs text-ink-secondary truncate mt-0.5">{title}</p>}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                className="relative rounded-xl p-2 border border-border-olive bg-cream-off text-olive hover:bg-olive-light transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-status-error text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-3 right-3 top-16 sm:top-auto sm:left-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white border border-border-olive shadow-modal z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 bg-cream-off border-b border-border-olive">
                    <span className="text-xs font-bold uppercase tracking-wider text-olive">
                      Notifications ({unreadCount} unread)
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-[11px] font-semibold text-olive hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectTab('notifications');
                        }}
                        className="text-[11px] font-semibold text-ink-secondary hover:text-olive"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border-olive/60">
                    {notifs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-ink-secondary">No notifications yet.</div>
                    ) : (
                      notifs.map((n) => (
                        <div key={n.id} className={`p-3.5 text-xs ${n.isRead ? 'bg-white' : 'bg-cream-off/80'}`}>
                          <p className="font-semibold text-ink">{n.title}</p>
                          <p className="text-ink-secondary mt-0.5 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl border border-border-olive bg-cream-off px-2.5 py-1.5 hover:bg-olive-light/60 transition-colors"
              >
                <Avatar name={user.fullName} photoFileId={user.photoFileId} size="sm" />
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-ink leading-tight max-w-[140px] truncate">
                    {user.fullName}
                  </p>
                  <p className="text-[10px] font-medium text-ink-secondary">{roleBadge}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-border-olive shadow-modal z-40 py-1.5">
                  <div className="px-4 py-2.5 border-b border-border-olive">
                    <p className="text-xs font-bold text-ink truncate">{user.fullName}</p>
                    <p className="text-[11px] text-ink-secondary">{user.registerNumber ?? user.phone ?? roleBadge}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSelectTab('profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink hover:bg-cream-off"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-olive" /> My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSelectTab('settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink hover:bg-cream-off"
                  >
                    <Settings className="h-3.5 w-3.5 text-olive" /> Account Settings
                  </button>
                  <div className="my-1 border-t border-border-olive" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-status-error hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          {(activeTab !== 'dashboard' || tabHistory.length > 0) && (
            <div className="mb-4 flex items-center gap-3 no-print">
              <button
                type="button"
                onClick={handleGoBack}
                className="dd-btn-secondary py-1.5 px-3 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>Back to {prevNavLabel}</span>
              </button>
              <span className="text-xs text-ink-secondary truncate">
                {activeNavLabel}
              </span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
