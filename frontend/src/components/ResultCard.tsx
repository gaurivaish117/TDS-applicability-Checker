import { AlertTriangle, CheckCircle2, CircleAlert, Copy, Printer, Scale } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmtDate, inr, pct } from "@/lib/format";
import type { TdsCheck } from "@/lib/types";

const TONE = {
  applicable: {
    wrap: "border-rose-200 bg-rose-50",
    text: "text-rose-900",
    chip: "bg-rose-100 text-rose-800 border-rose-200",
    Icon: CircleAlert,
    label: "TDS applicable",
  },
  not_applicable: {
    wrap: "border-emerald-200 bg-emerald-50",
    text: "text-emerald-900",
    chip: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Icon: CheckCircle2,
    label: "No TDS",
  },
  review: {
    wrap: "border-amber-200 bg-amber-50",
    text: "text-amber-900",
    chip: "bg-amber-100 text-amber-800 border-amber-200",
    Icon: AlertTriangle,
    label: "Needs review",
  },
} as const;

function summaryText(c: TdsCheck): string {
  const r = c.result;
  return [
    `TDS check — ${c.client_name} (ref ${c.id.slice(0, 8).toUpperCase()})`,
    `Nature: ${r.nature_label}`,
    `Result: ${r.headline}`,
    `Section: ${r.section_2025} (earlier ${r.old_section}, IT Act 1961)`,
    `Amount: ${inr(c.input.amount)} | TDS: ${inr(r.tds_amount)} | Net payable: ${inr(r.net_payable)}`,
    ...r.reasons.map((x) => `- ${x}`),
    ...r.compliance.map((x) => `${x.label}: ${x.value}`),
  ].join("\n");
}

export default function ResultCard({ check, compact = false }: { check: TdsCheck; compact?: boolean }) {
  const r = check.result;
  const tone = TONE[r.status];
  const limit = r.threshold_limit ?? 0;
  const progress = limit > 0 ? Math.min(100, (r.cumulative_amount / limit) * 100) : 100;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(check));
      toast.success("Summary copied");
    } catch {
      toast.error("Could not copy — select the text manually");
    }
  };

  return (
    <motion.div
      key={check.id}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      data-testid="result-applicability-card"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_0_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.18)]"
    >
      <div className={cn("border-b px-5 py-4", tone.wrap)}>
        <div className="flex items-start justify-between gap-3">
          <div className={cn("flex items-start gap-2.5", tone.text)}>
            <tone.Icon className="mt-0.5 size-5 shrink-0" />
            <div>
              <span
                data-testid="result-status-badge"
                className={cn("inline-block rounded-full border px-2 py-0.5 text-xs font-semibold", tone.chip)}
              >
                {tone.label}
              </span>
              <p data-testid="result-headline" className="mt-1.5 font-heading text-lg font-semibold leading-snug">
                {r.headline}
              </p>
            </div>
          </div>
          {r.higher_rate_no_pan && (
            <span
              data-testid="result-no-pan-flag"
              className="shrink-0 rounded-full border border-purple-200 bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800"
            >
              No-PAN rate
            </span>
          )}
        </div>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg bg-slate-900 p-4 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">TDS to deduct</p>
            <p data-testid="result-tds-amount-value" className="mt-1 font-mono text-2xl font-semibold tracking-tight">
              {inr(r.tds_amount)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {r.status === "applicable" ? `${pct(r.rate_percent)} on ${inr(r.taxable_base)}` : "Nothing to deduct"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              {r.nature_code === "salary" ? "Net annual salary" : "Net payable"}
            </p>
            <p data-testid="result-net-payable-value" className="mt-1 font-mono text-2xl font-semibold tracking-tight text-slate-900">
              {inr(r.net_payable)}
            </p>
            <p className="mt-1 text-xs text-slate-500">of {inr(check.input.amount)}</p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-start gap-2">
            <Scale className="mt-0.5 size-4 shrink-0 text-teal" />
            <div className="min-w-0">
              <p data-testid="result-section-code" className="font-mono text-sm font-medium text-slate-900">
                {r.section_2025}
              </p>
              <p className="text-xs text-slate-500">
                {r.nature_label} · earlier {r.old_section} (IT Act 1961)
              </p>
              {r.rate_basis && <p className="mt-1 text-xs text-slate-600">Rate: {r.rate_basis}</p>}
            </div>
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Threshold: {r.threshold_text}</span>
            </div>
            {limit > 0 && (
              <>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className={cn("h-full rounded-full", r.threshold_crossed ? "bg-rose-500" : "bg-emerald-500")}
                  />
                </div>
                <p data-testid="result-threshold-progress" className="mt-1 font-mono text-[11px] text-slate-500">
                  {inr(r.cumulative_amount)} / {inr(limit)}
                </p>
              </>
            )}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Why</p>
          <ul data-testid="result-reasons-list" className="mt-2 space-y-1.5">
            {r.reasons.map((x, i) => (
              <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" />
                {x}
              </li>
            ))}
          </ul>
        </div>

        {r.compliance.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Compliance steps</p>
            <dl data-testid="result-compliance-list" className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {r.compliance.map((c) => (
                <div key={c.label} className="flex justify-between gap-4 px-3 py-2 text-sm">
                  <dt className="text-slate-500">{c.label}</dt>
                  <dd className="text-right font-medium text-slate-800">{c.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {r.notes.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-700">Keep in mind</p>
            <ul data-testid="result-notes-list" className="mt-1.5 space-y-1">
              {r.notes.map((x, i) => (
                <li key={i} className="text-xs leading-relaxed text-amber-900">
                  {x}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="font-mono text-[11px] text-slate-400">
            REF {check.id.slice(0, 8).toUpperCase()} · {fmtDate(r.transaction_date)}
          </p>
          {!compact && (
            <div className="no-print flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} data-testid="btn-copy-summary">
                <Copy className="size-3.5" /> Copy
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()} data-testid="btn-print-memo">
                <Printer className="size-3.5" /> Print
              </Button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
