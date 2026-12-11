import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * Раскладки сцены. Компонент не проверяет имя темы — он читает токен
 * --stage-layout (DESIGN_SYSTEM § 6.1), поэтому пятая тема не потребует
 * правок в Stage.
 */
const LAYOUTS = ['full', 'split', 'vn', 'dashboard'] as const;

export type StageLayout = (typeof LAYOUTS)[number];

function isLayout(value: string): value is StageLayout {
  return (LAYOUTS as readonly string[]).includes(value);
}

function readLayout(): StageLayout {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 'full';
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--stage-layout')
    .trim();
  return isLayout(value) ? value : 'full';
}

export function useStageLayout(): StageLayout {
  const [layout, setLayout] = useState<StageLayout>(readLayout);

  useEffect(() => {
    setLayout(readLayout());
    const observer = new MutationObserver(() => setLayout(readLayout()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return layout;
}

export function Stage({ artwork, children }: { artwork?: ReactNode; children: ReactNode }) {
  const layout = useStageLayout();

  return (
    <section className="tm-stage" data-layout={layout} aria-label="Сцена">
      <div className="tm-stage-art">{artwork}</div>
      <div className="tm-stage-body">{children}</div>
    </section>
  );
}
