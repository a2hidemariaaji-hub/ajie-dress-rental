import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastNotice {
  id: number;
  type: 'success' | 'error';
  message: string;
}

export function Toast({
  notice,
  onDismiss
}: {
  notice: ToastNotice | null;
  onDismiss: () => void;
}) {
  if (!notice) return null;

  const isSuccess = notice.type === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 max-w-md bg-white border border-[#5B0F1F]/20 shadow-lg px-5 py-4 flex items-start gap-3"
    >
      {isSuccess ? (
        <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold tracking-wide uppercase text-[#5B0F1F] mb-0.5">
          {isSuccess ? 'Saved' : 'Attention'}
        </p>
        <p className="text-sm text-[#221719] leading-snug">{notice.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-[#5C4D50] hover:text-[#221719] p-1 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
