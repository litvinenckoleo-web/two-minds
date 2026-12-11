import { dict } from '../i18n';
import { Button } from '../ui/controls';
import { MilestoneNote, Panel, ScreenHeader } from '../ui/panels';

export function LobbyScreen() {
  const { lobby, common } = dict;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader eyebrow={common.milestoneNote} title={lobby.title} lead={lobby.lead} />

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title={lobby.waitingTitle}>
          <p className="text-caption text-ink-soft">{lobby.waitingText}</p>
        </Panel>

        <Panel title={lobby.startTitle}>
          <p id="lobby-start-hint" className="text-caption text-ink-soft">
            {lobby.startHint}
          </p>
          <Button disabled aria-describedby="lobby-start-hint">
            {lobby.startDisabled}
          </Button>
        </Panel>
      </div>

      <MilestoneNote>{common.milestoneNote}</MilestoneNote>
    </div>
  );
}
