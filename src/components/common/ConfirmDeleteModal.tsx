import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  checkboxLabel?: string;
  defaultCheckboxChecked?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (checked: boolean) => void | Promise<void>;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'تأكيد الحذف',
  checkboxLabel,
  defaultCheckboxChecked = false,
  loading = false,
  onCancel,
  onConfirm,
}) => {
  const [checked, setChecked] = useState(defaultCheckboxChecked);

  useEffect(() => {
    if (open) {
      setChecked(defaultCheckboxChecked);
    }
  }, [open, defaultCheckboxChecked]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full rounded-2xl bg-[#121216] border border-red-500/35 p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-red-400">
            <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#FAF8F5]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="إغلاق نافذة التأكيد"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#B5B0A6] leading-relaxed">{description}</p>

        {checkboxLabel && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#19191F] border border-white/[0.08] cursor-pointer text-xs text-[#FAF8F5]">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="w-4 h-4 accent-[#D4AF37]"
            />
            <span>{checkboxLabel}</span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[42px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs font-semibold text-[#B5B0A6] hover:text-white"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm(checked)}
            className="min-h-[42px] px-5 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-500 disabled:opacity-60 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{loading ? 'جاري الحذف...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
