import { useLayoutEffect, useState } from "react";
import { reducedMotion } from "./motion";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&/<>";

/** El texto se "descifra" una vez al montarse (usa `key` para repetirlo). El real nunca sale del DOM. */
export function Decode({ text }: { text: string }) {
  const [frame, setFrame] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: una sola vez por montaje; renombrar no lo repite
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const chars = [...text];
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const done = (now - start) / 400;
      if (done >= 1) return setFrame(null);
      setFrame(chars.map((c, i) => (c === " " || i < done * chars.length ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
      raf = requestAnimationFrame(tick);
    };
    tick(start);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span className="decode">
      <span className={frame === null ? undefined : "decode-hidden"}>{text}</span>
      {frame !== null && <span className="decode-frame" aria-hidden="true">{frame}</span>}
    </span>
  );
}
