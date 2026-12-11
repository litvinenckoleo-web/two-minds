import { dict } from '../i18n';
import { ButtonLink } from '../ui/controls';
import { MilestoneNote, ScreenHeader } from '../ui/panels';

export function LibraryScreen() {
  const { library, common } = dict;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader eyebrow={common.milestoneNote} title={library.title} lead={library.lead} />

      <section className="flex flex-col items-center gap-3 rounded-md border border-dashed border-line bg-surface-1/50 px-6 py-14 text-center">
        <span aria-hidden="true" className="font-display text-display-2 text-ink-muted">
          ◇
        </span>
        <h2 className="text-h1">{library.emptyTitle}</h2>
        <p className="max-w-[46ch] text-ink-soft">{library.emptyText}</p>
        <ButtonLink to="/setup" className="mt-3">
          {library.emptyCta}
        </ButtonLink>
      </section>

      <MilestoneNote>{library.filtersNote}</MilestoneNote>
    </div>
  );
}
