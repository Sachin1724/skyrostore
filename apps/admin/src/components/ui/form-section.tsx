import type { ReactNode } from "react";

type FormSectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export function FormSection({ title, description, children }: FormSectionProps) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5">
      <div className="grid gap-4 lg:grid-cols-[220px_1fr] lg:gap-8">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          {description ? <p className="mt-1 text-xs text-gray-500">{description}</p> : null}
        </div>
        <div className="space-y-4">{children}</div>
      </div>
    </section>
  );
}
