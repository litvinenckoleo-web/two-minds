import { dict } from '../i18n';
import { ButtonLink } from '../ui/controls';
import { MilestoneNote, Panel, ScreenHeader } from '../ui/panels';

export function EndingScreen() {
  const { ending, common } = dict;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader eyebrow={common.milestoneNote} title={ending.title} lead={ending.lead} />

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title={ending.commonTitle}>
          <p className="text-caption text-ink-soft">{ending.commonText}</p>
        </Panel>

        <Panel title={ending.personalTitle}>
          <p className="tm-micro text-secret">{ending.personalTitle}</p>
          <p className="text-caption text-ink-soft">{ending.personalText}</p>
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink to="/library">{ending.againCta}</ButtonLink>
        <MilestoneNote>{common.milestoneNote}</MilestoneNote>
      </div>
    </div>
  );
}
