import type { ReactNode } from 'react';

/** Поверхность с причиной существования (DESIGN_SYSTEM § 1): панель, а не «карточка». */
export function Panel({
  title,
  label,
  children,
  className = '',
}: {
  title?: string;
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-md border border-line bg-surface-1 p-5 ${className}`}>
      {label ? <p className="tm-micro mb-2">{label}</p> : null}
      {title ? <h2 className="mb-3 text-h2">{title}</h2> : null}
      <div className="flex flex-col gap-3 text-ink-soft">{children}</div>
    </section>
  );
}

/**
 * Честная пометка «здесь пока заглушка»: в L1 экраны нарисованы, но данные
 * придут из движка и сети в следующих вехах.
 */
export function MilestoneNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-sm border border-dashed border-line px-3 py-2 text-caption text-ink-muted">
      {children}
    </p>
  );
}

/** Заголовок экрана: микро-метка вехи + крупный заголовок + лид. */
export function ScreenHeader({
  eyebrow,
  title,
  lead,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
}) {
  return (
    <header className="mb-8 flex flex-col gap-3">
      {eyebrow ? <p className="tm-micro">{eyebrow}</p> : null}
      <h1 className="text-display-2">{title}</h1>
      {lead ? <p className="max-w-[62ch] text-ink-soft">{lead}</p> : null}
    </header>
  );
}
