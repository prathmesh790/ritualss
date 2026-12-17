import React, { useEffect, useRef, useState } from 'react';
import { BrandMark } from './BrandMark';
import { useRituals } from '../store/RitualsContext';
import { AppRoute } from '../types';

interface CustomerShellProps {
  activeNav: 'browse' | 'groups' | 'history' | 'following';
  showCartBadge?: boolean;
  onCartClick?: () => void;
  children: React.ReactNode;
}

export function CustomerShell({ activeNav, showCartBadge = true, onCartClick, children }: CustomerShellProps) {
  const {
    session,
    cart,
    notifications,
    navigate,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  } = useRituals();

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navItems: { key: CustomerShellProps['activeNav']; label: string; route: AppRoute }[] = [
    { key: 'browse', label: 'Browse', route: 'customer-home' },
    { key: 'groups', label: 'Group Orders', route: 'group-detail' },
    { key: 'history', label: 'Order History', route: 'order-history' },
    { key: 'following', label: 'Following', route: 'following' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Shared Customer Shell Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest/90 backdrop-blur-md border-b border-light-outline-variant/80 shadow-[0_1px_12px_rgba(6,59,46,0.05)]">
        <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-xl">
            <button
              type="button"
              onClick={() => navigate('customer-home')}
              className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-DEFAULT cursor-pointer shrink-0 group"
            >
              <BrandMark className="w-10 h-10 transition-transform duration-200 group-hover:scale-105" />
              <div className="flex items-center gap-2">
                <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">Rituals</span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-light-secondary-container/25 text-light-secondary font-label text-[10px] uppercase tracking-wider">
                  Campus
                </span>
              </div>
            </button>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1 bg-light-surface-container-low p-1 rounded-full border border-light-outline-variant/70">
              {navItems.map((item) => {
                const isActive = item.key === activeNav;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigate(item.route)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`px-4 py-1.5 rounded-full font-label text-label-md transition-all duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary shadow-xs'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((open) => !open)}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant transition-colors duration-state-change hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  notifications
                </span>
              </button>
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-mono text-[11px] flex items-center justify-center ring-2 ring-light-surface-container-lowest tabular-nums"
                >
                  {unreadCount}
                </span>
              )}

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="In-app notifications"
                  className="absolute right-0 mt-2 w-80 sm:w-96 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-40 overflow-hidden"
                >
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between bg-light-surface-container-low">
                    <span className="font-title text-title-md text-light-on-surface">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-light-outline-variant">
                    {notifications.length === 0 ? (
                      <div className="p-gutter-md text-center font-body text-body-sm text-light-on-surface-variant">
                        No follower alerts yet.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(notif.id);
                            setNotifOpen(false);
                            if (notif.groupId) {
                              navigate('group-detail', { groupId: notif.groupId });
                            } else {
                              navigate('order-history');
                            }
                          }}
                          className={`w-full text-left px-gutter-md py-gutter-sm flex items-start justify-between gap-gutter-sm hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer ${
                            notif.unread ? 'bg-light-surface-container-low' : 'bg-light-surface-container-lowest'
                          }`}
                        >
                          <div className="min-w-0">
                            <span
                              className={`font-label text-label-sm block ${
                                notif.unread ? 'text-light-primary' : 'text-light-on-surface-variant'
                              }`}
                            >
                              {notif.unread ? `Unread · ${notif.timeAgo}` : `Read · ${notif.timeAgo}`}
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface text-pretty">
                              <strong className="font-medium">
                                {notif.hostName} ({notif.hostHandle})
                              </strong>{' '}
                              {notif.customMessage ||
                                `opened a group order for ${notif.store} (${notif.meetingPoint}).`}
                            </p>
                          </div>
                          <span className="material-symbols-outlined text-light-primary text-title-md shrink-0 mt-1" aria-hidden="true">
                            arrow_forward
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="px-gutter-md py-gutter-xs border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Followers-only alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('following');
                      }}
                      className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Public User ID */}
            {session.authenticated ? (
              <button
                type="button"
                onClick={() => navigate('following')}
                className="hidden sm:flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-light-primary text-title-md" aria-hidden="true">
                  person
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface">{session.handle}</span>
              </button>
            ) : null}

            {/* Cart Summary Button */}
            {showCartBadge && (
              <button
                type="button"
                onClick={() => {
                  if (onCartClick) {
                    onCartClick();
                  } else {
                    navigate('customer-home');
                  }
                }}
                className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  shopping_bag
                </span>
                <span className="tabular-nums">
                  Cart ({totalQty}) · ₹{subtotal}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (session.authenticated ? logout() : navigate('login'))}
              className="hidden lg:inline-flex px-3.5 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap shrink-0 cursor-pointer"
            >
              {session.authenticated ? 'Sign out' : 'Sign in'}
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-light-outline-variant px-gutter-md py-1.5 flex items-center justify-between gap-gutter-xs overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = item.key === activeNav;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.route)}
                className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-3 py-1 rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface whitespace-nowrap shrink-0 cursor-pointer"
          >
            Roles
          </button>
        </nav>
      </header>

      {children}

      {/* Shared Customer Footer */}
      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest mt-section">
        <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant">
          <div className="flex items-center gap-gutter-sm">
            <BrandMark className="w-7 h-7" />
            <span>Rituals Campus Pilot · Offline payment at common meeting point</span>
          </div>
          <div className="flex items-center gap-gutter-md">
            <span className="font-mono text-mono-sm">INR (₹) · Followers-only group alerts</span>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-3 py-1 rounded-full border border-light-outline-variant font-label text-label-sm text-light-primary hover:border-light-primary cursor-pointer"
            >
              {session.authenticated ? 'Switch role' : 'Sign in'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
