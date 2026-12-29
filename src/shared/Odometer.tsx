const DIGITS = [..."0123456789"];

/** Cifra que rueda hasta su valor (overview.css). Los lectores de pantalla reciben solo el número. */
export function Odometer({ value }: { value: number }) {
  const digits = [...String(value)];
  return (
    <span className="odo">
      <span className="sr-only">{value}</span>
      <span className="odo-strip" aria-hidden>
        {digits.map((digit, i) => (
          // La clave cuenta desde las unidades: así cada columna conserva su posición al crecer el número.
          // biome-ignore lint/suspicious/noArrayIndexKey: la posición es la identidad del dígito
          <span className="odo-col" key={digits.length - i}>
            <span style={{ transform: `translateY(-${digit}em)` }}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
