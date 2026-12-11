import { dict } from '../i18n';
import { MilestoneNote, Panel, ScreenHeader } from '../ui/panels';
import { ThemeSwitcher } from '../ui/theme-switcher';

export function RoomSetupScreen() {
  const { setup, common } = dict;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <div className="flex flex-col gap-6">
        <ScreenHeader eyebrow={common.milestoneNote} title={setup.title} lead={setup.lead} />

        <Panel title={setup.themeSectionTitle}>
          <p className="text-caption text-ink-soft">{setup.themeSectionText}</p>
          <ThemeSwitcher />
        </Panel>
      </div>

      <aside className="lg:sticky lg:top-24">
        <Panel title={setup.pendingTitle}>
          <ul className="flex list-none flex-col gap-2 p-0">
            {setup.pending.map((item) => (
              <li key={item} className="flex gap-2 text-caption">
                <span aria-hidden="true" className="text-ink-muted">
                  —
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <MilestoneNote>{setup.pendingNote}</MilestoneNote>
        </Panel>
      </aside>
    </div>
  );
}
