/** "1 día" / "2 días" según las reglas de plural del idioma. */
export function pluralFor(locale: string) {
  const rules = new Intl.PluralRules(locale);
  return (n: number, one: string, other: string) => `${n} ${rules.select(n) === "one" ? one : other}`;
}
