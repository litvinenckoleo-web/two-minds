import { dict } from '../i18n';
import { ButtonLink } from '../ui/controls';

export function NotFoundScreen() {
  const { notFound } = dict;

  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-display-2">{notFound.title}</h1>
      <p className="max-w-[46ch] text-ink-soft">{notFound.text}</p>
      <ButtonLink to="/">{notFound.cta}</ButtonLink>
    </div>
  );
}
