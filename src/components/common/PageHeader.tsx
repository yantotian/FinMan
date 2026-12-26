import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 flex-1">
          {eyebrow ? <p className="ed-meta mb-2">{eyebrow}</p> : null}
          <h1 className="text-2xl md:text-4xl text-balance">{title}</h1>
          {description ? (
            <p className="mt-2 max-w-prose text-sm text-muted-foreground text-pretty md:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className="sig-masthead-rule mt-6" aria-hidden="true" />
    </div>
  );
}
