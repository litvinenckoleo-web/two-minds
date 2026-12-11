import { dict } from '../i18n';
import { ButtonLink } from '../ui/controls';
import { MilestoneNote } from '../ui/panels';

export function HomeScreen() {
  const { app, home, common } = dict;

  return (
    <div className="flex flex-col gap-14">
      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
        <div className="flex flex-col gap-5">
          <p className="tm-micro">{app.name}</p>
          <h1 className="text-display-1 whitespace-pre-line">{home.title}</h1>
          <p className="tm-prose text-ink-soft">{home.lead}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/library">{home.primaryCta}</ButtonLink>
            <ButtonLink to="/setup" variant="secondary">
              {home.secondaryCta}
            </ButtonLink>
          </div>
        </div>

        <MilestoneNote>{common.milestoneNote}</MilestoneNote>
      </section>

      <section aria-labelledby="steps-title" className="flex flex-col gap-5">
        <h2 id="steps-title" className="tm-micro">
          {home.stepsLabel}
        </h2>
        <ol className="grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
          {home.steps.map((step) => (
            <li key={step.index} className="flex flex-col gap-1">
              <span className="tm-micro">{step.index}</span>
              <span className="font-display text-h2">{step.title}</span>
              <span className="text-caption text-ink-soft">{step.text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
