import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X, Bell } from 'lucide-react';
import { apiFetch, formatDateTime } from '../lib/api';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#E3E0D8] pb-4">
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1F2937]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-[#6B7280]">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading records…' }) => (
  <div className="rounded-lg border border-[#E3E0D8] bg-white p-8 text-center text-sm text-[#6B7280]">
    {label}
  </div>
);

export const EmptyBlock: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="rounded-lg border border-[#E3E0D8] bg-white p-10 text-center">
    <h3 className="font-display text-base font-semibold text-[#1F2937]">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B7280]">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const AlertMessage: React.FC<{
  kind: 'error' | 'success' | 'warning';
  message: string;
  onDismiss?: () => void;
}> = ({ kind, message, onDismiss }) => {
  const styles =
    kind === 'error'
      ? 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
      : kind === 'warning'
      ? 'border-[#D97706]/30 bg-[#FFFBEB] text-[#92400E]'
      : 'border-[#52796F]/30 bg-[#E9F0EE] text-[#2F3E46]';

  return (
    <div className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm ${styles}`}>
      <div className="flex items-start gap-2.5">
        {kind === 'success' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="opacity-70 hover:opacity-100" aria-label="Dismiss message">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, maxWidth = 'max-w-xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4 overflow-y-auto">
      <div className={`w-full ${maxWidth} rounded-lg border border-[#E3E0D8] bg-white p-6 my-8 max-h-[90vh] overflow-y-auto`}>
        <div className="mb-4 flex items-center justify-between border-b border-[#E3E0D8] pb-3">
          <h2 className="font-display text-lg font-semibold text-[#1F2937]">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-[#6B7280] hover:bg-[#F2F0EC] hover:text-[#1F2937]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ResilientImage: React.FC<{
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = 'h-48 w-full object-cover', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-[#E9F0EE] text-[#2F3E46] ${className}`}>
        <span className="font-display text-sm font-medium px-4 text-center">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const NotificationCenter: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; is_read: number; created_at: string }>>([]);
  const [unread, setUnread] = useState(0);

  const load = async () => {
    try {
      const data = await apiFetch<{ notifications: typeof items; unreadCount: number }>('/api/auth/notifications');
      setItems(data.notifications);
      setUnread(data.unreadCount);
    } catch {
      // ignore if signed out
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/api/auth/notifications/${id}/read`, { method: 'POST' });
    load();
  };

  const markAllRead = async () => {
    await apiFetch('/api/auth/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load();
        }}
        className="relative inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC] whitespace-nowrap shrink-0"
        aria-label="Open notifications"
      >
        <Bell className="h-3.5 w-3.5" />
        <span>Alerts</span>
        {unread > 0 && <span className="font-mono-num text-[#C05621] font-semibold">({unread})</span>}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-[#E3E0D8] bg-white z-40">
          <div className="flex items-center justify-between border-b border-[#E3E0D8] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#1F2937]">Notifications</span>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs font-medium text-[#C05621] hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E3E0D8]">
            {items.length === 0 ? (
              <p className="p-4 text-xs text-[#6B7280]">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && markRead(n.id)}
                  className={`p-3.5 text-xs cursor-pointer transition-colors hover:bg-[#F9F8F6] ${
                    n.is_read ? 'opacity-70' : 'bg-[#F2F0EC]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#1F2937]">{n.title}</span>
                    {!n.is_read && <span className="text-[11px] font-medium text-[#C05621] shrink-0">New</span>}
                  </div>
                  <p className="mt-1 text-[#6B7280] leading-relaxed">{n.message}</p>
                  <p className="mt-1.5 font-mono-num text-[11px] text-[#6B7280]">{formatDateTime(n.created_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
