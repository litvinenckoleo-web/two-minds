import { dict } from '../i18n';
import { MilestoneNote } from '../ui/panels';
import { Stage } from '../ui/stage';

const CHOICE_KEYS = [1, 2, 3] as const;

export function GameScreen() {
  const { game, common } = dict;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
      <div className="flex flex-col gap-4">
        <h1 className="sr-only">{game.title}</h1>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="tm-micro">{game.title}</p>
          <p className="tm-micro">{common.milestoneNote}</p>
        </div>

        <Stage artwork={<span className="tm-micro relative z-10">{game.sceneDemoName}</span>}>
          <p className="tm-micro">{game.location}</p>

          <p className="tm-prose" aria-live="polite">
            {game.narration}
          </p>

          <div className="flex flex-col gap-2">
            <p id="choices-title" className="tm-micro">
              {game.choicesTitle}
            </p>
            <ol aria-labelledby="choices-title" className="m-0 flex list-none flex-col gap-2 p-0">
              {CHOICE_KEYS.map((key, index) => (
                <li key={key}>
                  <button
                    type="button"
                    disabled
                    className="flex w-full items-center gap-3 rounded-sm border border-line bg-surface-1/70 px-4 py-3 text-left text-caption text-ink-muted transition-colors disabled:cursor-not-allowed"
                  >
                    <span className="tm-micro w-4 shrink-0">{key}</span>
                    <span>{game.choiceStub.replace('{index}', String(index + 1))}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="text-caption text-ink-muted">{game.choicesDisabledHint}</p>
          </div>

          <p className="tm-micro">
            {game.timerLabel}: {game.timerOff}
          </p>
        </Stage>
      </div>

      <aside className="flex flex-col gap-3 rounded-md border border-line bg-surface-1 p-5">
        <p className="tm-micro text-secret">{game.personalTitle}</p>
        <p className="text-caption text-ink-soft">{game.personalText}</p>
        <MilestoneNote>{common.milestoneNote}</MilestoneNote>
      </aside>
    </div>
  );
}
