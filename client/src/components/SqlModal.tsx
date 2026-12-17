import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';

interface SqlModalProps {
  open: boolean;
  sql: string;
  onClose: () => void;
}

export function SqlModal({ open, sql, onClose }: SqlModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  async function handleCopy() {
    await navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              SQL-запрос управленческой отчётности
            </h3>
            <p className="text-xs text-slate-500">
              Исполняется напрямую из файла server/src/db/report.sql при каждом обновлении дашборда
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Скопировано
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Копировать
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-5">
          <pre className="rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{sql}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
