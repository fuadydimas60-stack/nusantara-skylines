import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { AdvisorNotification } from '../types/city';

interface AdvisorToastProps {
  notification: AdvisorNotification | null;
}

export const AdvisorToast: React.FC<AdvisorToastProps> = ({ notification }) => {
  if (!notification) return null;

  const Icon =
    notification.severity === 'warning'
      ? AlertTriangle
      : notification.severity === 'success'
        ? CheckCircle2
        : Info;

  const tone =
    notification.severity === 'warning'
      ? 'border-amber-400/40 text-amber-200'
      : notification.severity === 'success'
        ? 'border-emerald-400/40 text-emerald-200'
        : 'border-sky-400/35 text-sky-100';

  return (
    <div className="fixed safe-top-banner left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-md flex justify-center">
      <div
        className={`hud-surface-subtle rounded-xl px-3.5 py-2 flex items-center gap-2 shadow-xl border ${tone}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="text-xs font-medium leading-snug">{notification.message}</span>
      </div>
    </div>
  );
};
