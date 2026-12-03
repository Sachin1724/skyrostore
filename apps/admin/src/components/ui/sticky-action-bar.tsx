import type { ReactNode } from "react";

type StickyActionBarProps = {
  dirty?: boolean;
  message?: string;
  children: ReactNode;
};

export function StickyActionBar({ dirty, message, children }: StickyActionBarProps) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-gray-200 bg-white/95 px-4 py-3 shadow-sm sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div aria-live="polite" className="text-xs text-gray-600">
          {dirty ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
              <span>Unsaved changes</span>
            </span>
          ) : message ? (
            <span>{message}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </div>
  );
}
