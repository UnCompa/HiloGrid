const COORDS = [4, 12, 20];
// Puntos que recorre el hilo (una sola línea continua)
const ON_THREAD = new Set(["4,4", "12,4", "12,12", "20,12", "20,20"]);

/** Isotipo: cuadrícula 3×3 atravesada por un hilo continuo que conecta algunos puntos. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 4H12V12H20V20" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {COORDS.flatMap((y) =>
        COORDS.map((x) => {
          const on = ON_THREAD.has(`${x},${y}`);
          return <circle key={`${x},${y}`} cx={x} cy={y} r={on ? 2 : 1.4} fill={on ? "var(--accent)" : "var(--text-2)"} />;
        }),
      )}
    </svg>
  );
}

export function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <span>HiloGrid</span>
    </div>
  );
}
