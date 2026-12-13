export const sg = (v: number, d = 0) => {
  const a = Math.abs(v).toFixed(d);
  return `${+a === 0 ? "" : v > 0 ? "+" : "−"}${a}`;
};
export const neg = (v: number | string) => String(v).replace("-", "−");
export const usd = (v: number) => `${v < 0 ? "−" : "+"}$${Math.abs(v).toFixed(2)}`;
export const num = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const date = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const books: Record<string, string> = { reopen: "US weekend reversal", krjp: "Asia pre-open, Korea and Japan", cn: "Asia pre-open, China and Hong Kong" };
export const long = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const word = (n: number) => words[n] ?? String(n);
export const Word = (n: number) => word(n).replace(/^./, (c) => c.toUpperCase());
