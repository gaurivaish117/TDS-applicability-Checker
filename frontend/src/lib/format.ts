const INR = new Intl.NumberFormat("en-IN", { style:
"currency", currency: "INR", maximumFractionDigits: 0 });

export const inr = (v:
number) => INR.format(Math.round(v || 0));

export const pct = (v: number) => `$
{Number(v.toFixed(2))}%`;

export function words(v: number): string {
 if (!v) return "";

if (v >= 1e7) return `${Number((v / 1e7).toFixed(2))} crore`;
 if (v >= 1e5) return `$
{Number((v / 1e5).toFixed(2))} lakh`;
 if (v >= 1e3) return `${Number((v / 1e3).toFixed(1))}
thousand`;
 return String(v);
}

export function fmtDate(iso: string | null | undefined):
string {
 if (!iso) return "—";
 const d = new Date(iso.length === 10 ? `${iso}T00:00:00` :
iso);
 return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year:
"numeric" });
}

export function fmtDateTime(iso: string): string {
 return new
Date(iso).toLocaleString("en-IN", {
 day: "2-digit",
 month: "short",
 year:
"numeric",
 hour: "2-digit",
 minute: "2-digit",

});
}
