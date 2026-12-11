/**
 * Атмосферные слои темы (DESIGN_SYSTEM § 6.2): зерно, виньетка, скан-линии.
 * Ровно три слоя, все декоративные и не перехватывают события.
 * Интенсивность задаётся токенами темы, компонент имён тем не знает.
 */
export function Atmosphere() {
  return (
    <div className="tm-atmosphere" aria-hidden="true">
      <div className="tm-grain" />
      <div className="tm-vignette" />
      <div className="tm-scanlines" />
    </div>
  );
}
