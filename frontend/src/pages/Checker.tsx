import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Calculator, FileCheck2, Globe2, Landmark, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ResultCard from "@/components/ResultCard";
import SiteHeader from "@/components/SiteHeader";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { inr, words } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  PAYEE_LABELS,
  PAYER_LABELS,
  type CheckInput,
  type NatureRule,
  type PayeeType,
  type PayerType,
  type Residency,
  type TdsCheck,
} from "@/lib/types";

interface FormState {
  client_name: string;
  client_contact: string;
  transaction_date: string;
  payer_type: PayerType;
  payee_residency: Residency;
  payee_type: PayeeType;
  pan_available: boolean;
  nature: string;
  amount: string;
  prior_aggregate: string;
  senior_citizen: boolean;
  declaration_submitted: boolean;
  buyer_turnover_above_10cr: boolean;
  stamp_duty_value: string;
  use_lower_cert: boolean;
  lower_cert_rate: string;
  trc_form10f: boolean;
  dtaa_rate: string;
}

const EMPTY: FormState = {
  client_name: "",
  client_contact: "",
  transaction_date: "",
  payer_type: "company",
  payee_residency: "resident",
  payee_type: "individual",
  pan_available: true,
  nature: "",
  amount: "",
  prior_aggregate: "",
  senior_citizen: false,
  declaration_submitted: false,
  buyer_turnover_above_10cr: false,
  stamp_duty_value: "",
  use_lower_cert: false,
  lower_cert_rate: "",
  trc_form10f: false,
  dtaa_rate: "",
};

const PRESETS: { id: string; label: string; patch: Partial<FormState> }[] = [
  { id: "freelancer", label: "Freelance developer bill · ₹85,000", patch: { payer_type: "company", payee_type: "individual", nature: "professional_fees", amount: "85000" } },
  { id: "office-rent", label: "Office rent · ₹75,000/mo", patch: { payer_type: "company", payee_type: "individual", nature: "rent_land_building", amount: "75000" } },
  { id: "raw-material", label: "Raw material · ₹65 lakh", patch: { payer_type: "company", payee_type: "company", nature: "purchase_of_goods", amount: "6500000", buyer_turnover_above_10cr: true } },
  { id: "flat", label: "Buying a flat · ₹80 lakh", patch: { payer_type: "individual_huf_non_audit", payee_type: "individual", nature: "property_purchase", amount: "8000000" } },
  { id: "no-pan", label: "Contractor without PAN · ₹1.2 lakh", patch: { payer_type: "firm_llp", payee_type: "individual", nature: "contractor", amount: "120000", pan_available: false } },
  { id: "foreign-saas", label: "Royalty to US company · ₹5 lakh", patch: { payer_type: "company", payee_residency: "non_resident", payee_type: "company", nature: "nr_royalty_fts", amount: "500000", trc_form10f: true, dtaa_rate: "15" } },
];

const CHIPS = [25000, 50000, 100000, 500000, 5000000, 10000000];

function Step({ n, title, children, icon: Icon }: { n: number; title: string; children: React.ReactNode; icon: typeof Landmark }) {
  return (
    <section className="animate-rise rounded-xl border border-slate-200 bg-white p-5 sm:p-6" style={{ animationDelay: `${n * 60}ms` }}>
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-7 place-items-center rounded-md bg-slate-900 font-mono text-xs font-semibold text-white">{n}</span>
        <h2 className="font-heading text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
        <Icon className="ml-auto size-4 text-slate-400" />
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-slate-700">{label}</Label>
      {children}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Toggle({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 transition-colors duration-200 hover:border-teal/50 hover:bg-teal-50/40">
      <Checkbox data-testid={id} checked={checked} onCheckedChange={(c) => onChange(Boolean(c))} className="mt-0.5" />
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const body = e.body as { detail?: unknown } | null;
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail)) return "Please check the highlighted fields and try again.";
  }
  return "Could not reach the checker. Please try again.";
}

export default function Checker() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [result, setResult] = useState<TdsCheck | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const rulesQ = useQuery({ queryKey: ["rules"], queryFn: () => apiGet<NatureRule[]>("/rules") });
  const rules = rulesQ.data ?? [];
  const rule = rules.find((r) => r.code === form.nature);
  const has = (f: string) => rule?.fields.includes(f) ?? false;
  const nr = form.payee_residency === "non_resident";

  const groups = useMemo(() => {
    const g: Record<string, NatureRule[]> = {};
    rules.filter((r) => r.residency === form.payee_residency).forEach((r) => (g[r.group] ??= []).push(r));
    return g;
  }, [rules, form.payee_residency]);

  const showPrior = !!rule && !has("monthly") && !has("annual") && !has("stamp_duty") && !nr && form.nature !== "vda_transfer" && form.nature !== "ecommerce" && form.nature !== "lottery_winnings" && form.nature !== "director_remuneration";
  const amountLabel = has("annual") ? "Estimated annual gross salary (₹)" : has("monthly") ? "Monthly rent (₹)" : has("stamp_duty") ? "Sale consideration (₹)" : "Amount of this payment / credit (₹)";

  const check = useMutation({
    mutationFn: (body: CheckInput) => apiPost<TdsCheck>("/tds/check", body),
    onSuccess: (data) => {
      setResult(data);
      toast.success("Check complete — shared with your advisor");
      if (window.innerWidth < 1024) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.client_name.trim()) return toast.error("Please enter your name or business name");
    if (!form.nature) return toast.error("Please choose the nature of payment");
    if (!amount || amount <= 0) return toast.error("Please enter a valid amount");
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    check.mutate({
      client_name: form.client_name.trim(),
      client_contact: form.client_contact.trim(),
      payer_type: form.payer_type,
      payee_residency: form.payee_residency,
      payee_type: form.payee_type,
      pan_available: form.pan_available,
      nature: form.nature,
      amount,
      prior_aggregate: showPrior ? Number(form.prior_aggregate) || 0 : 0,
      transaction_date: form.transaction_date || null,
      senior_citizen: has("senior_citizen") && form.senior_citizen,
      declaration_submitted: has("declaration") && form.declaration_submitted,
      buyer_turnover_above_10cr: has("buyer_turnover") && form.buyer_turnover_above_10cr,
      stamp_duty_value: has("stamp_duty") ? Number(form.stamp_duty_value) || 0 : 0,
      lower_cert_rate: has("lower_cert") && form.use_lower_cert ? num(form.lower_cert_rate) : null,
      dtaa_rate: has("dtaa") && form.trc_form10f ? num(form.dtaa_rate) : null,
      trc_form10f: has("dtaa") && form.trc_form10f,
    });
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setForm((f) => ({ ...EMPTY, client_name: f.client_name, client_contact: f.client_contact, ...p.patch }));
    setResult(null);
  };

  const reset = () => {
    setForm(EMPTY);
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="no-print relative overflow-hidden bg-ink text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
        <div className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-teal-500/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">Income-tax Act, 2025 · Tax Year 2026-27</p>
            <h1 className="mt-4 font-heading text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.5rem]">
              Should you deduct TDS<br className="hidden sm:block" /> on this payment?
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              Describe the transaction and get the applicable section, threshold test, rate, amount to deduct and deposit deadlines —
              mapped to Sections 392 and 393 of the new Act.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              <span className="flex items-center gap-2"><FileCheck2 className="size-4 text-teal-300" /> 25+ payment types</span>
              <span className="flex items-center gap-2"><Globe2 className="size-4 text-teal-300" /> Residents & non-residents</span>
              <span className="flex items-center gap-2"><Landmark className="size-4 text-teal-300" /> New Rules 2026 form numbers</span>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                <Sparkles className="size-3.5 text-teal-300" /> Try an example
              </p>
              <div className="mt-4 grid gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`preset-example-${p.id}`}
                    onClick={() => applyPreset(p)}
                    className="group flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left text-sm text-slate-200 transition-[background-color,border-color,transform] duration-200 hover:-translate-y-px hover:border-teal-400/50 hover:bg-white/[0.08]"
                  >
                    {p.label}
                    <ArrowRight className="size-4 text-slate-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-teal-300" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <form onSubmit={submit} className="no-print space-y-5 lg:col-span-7" data-testid="tds-check-form">
            <Step n={1} title="About you" icon={FileCheck2}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name / business name *">
                  <Input data-testid="input-client-name" value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="e.g. Sharma Traders Pvt Ltd" />
                </Field>
                <Field label="Email or phone (optional)">
                  <Input data-testid="input-client-contact" value={form.client_contact} onChange={(e) => set("client_contact", e.target.value)} placeholder="So your advisor can follow up" />
                </Field>
                <Field label="Date of payment / credit" hint="Leave blank for today">
                  <Input data-testid="input-transaction-date" type="date" value={form.transaction_date} onChange={(e) => set("transaction_date", e.target.value)} />
                </Field>
                <Field label="You (the payer) are">
                  <Select value={form.payer_type} onValueChange={(v: string) => set("payer_type", v as PayerType)}>
                    <SelectTrigger data-testid="select-payer-type" className="w-full">
                      <SelectValue>{(v) => PAYER_LABELS[v as PayerType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(PAYER_LABELS) as PayerType[]).map((k) => (
                        <SelectItem key={k} value={k} data-testid={`payer-option-${k}`}>{PAYER_LABELS[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              {form.payer_type.startsWith("individual") && (
                <p className="mt-3 text-xs text-slate-500">
                  Audit limits: business turnover above ₹1 crore or professional receipts above ₹50 lakh in the preceding year.
                </p>
              )}
            </Step>

            <Step n={2} title="Who are you paying?" icon={Globe2}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Payee residency">
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    {(["resident", "non_resident"] as Residency[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        data-testid={`toggle-residency-${r}`}
                        onClick={() => setForm((f) => ({ ...f, payee_residency: r, nature: "" }))}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-200",
                          form.payee_residency === r ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
                        )}
                      >
                        {r === "resident" ? "Resident in India" : "Non-resident"}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Payee is a">
                  <Select value={form.payee_type} onValueChange={(v: string) => set("payee_type", v as PayeeType)}>
                    <SelectTrigger data-testid="select-payee-type" className="w-full">
                      <SelectValue>{(v) => PAYEE_LABELS[v as PayeeType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(PAYEE_LABELS) as PayeeType[]).map((k) => (
                        <SelectItem key={k} value={k} data-testid={`payee-option-${k}`}>{PAYEE_LABELS[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Toggle id="switch-has-pan" checked={form.pan_available} onChange={(v) => set("pan_available", v)} label="Payee has furnished a valid PAN" hint="Missing or inoperative PAN means a higher rate" />
                {has("senior_citizen") && (
                  <Toggle id="switch-senior-citizen" checked={form.senior_citizen} onChange={(v) => set("senior_citizen", v)} label="Payee is a senior citizen" hint="60 years or above" />
                )}
              </div>
            </Step>

            <Step n={3} title="Transaction details" icon={Calculator}>
              <div className="space-y-4">
                <Field label="Nature of payment *" hint={rule?.description}>
                  <Select value={form.nature} onValueChange={(v: string) => set("nature", v)}>
                    <SelectTrigger data-testid="select-payment-nature" className="w-full">
                      <SelectValue placeholder={rulesQ.isError ? "Payment types unavailable right now" : "Choose what the payment is for"}>
                        {(v) => rules.find((r) => r.code === v)?.label ?? "Choose what the payment is for"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(groups).map(([g, items]) => (
                        <SelectGroup key={g}>
                          <SelectLabel>{g}</SelectLabel>
                          {items.map((r) => (
                            <SelectItem key={r.code} value={r.code} data-testid={`nature-option-${r.code}`}>{r.label}</SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={amountLabel} hint={form.amount ? `${inr(Number(form.amount))} · ${words(Number(form.amount))}` : undefined}>
                    <Input data-testid="input-transaction-amount" inputMode="decimal" type="number" min={0} value={form.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0" className="font-mono" />
                  </Field>
                  {showPrior && (
                    <Field label="Already paid to this payee this tax year (₹)" hint="Same nature, from 1 April. Used for aggregate thresholds">
                      <Input data-testid="input-aggregate-amount" type="number" min={0} value={form.prior_aggregate} onChange={(e) => set("prior_aggregate", e.target.value)} placeholder="0" className="font-mono" />
                    </Field>
                  )}
                  {has("stamp_duty") && (
                    <Field label="Stamp duty value (₹)" hint="TDS is on the higher of consideration and stamp duty value">
                      <Input data-testid="input-stamp-duty-value" type="number" min={0} value={form.stamp_duty_value} onChange={(e) => set("stamp_duty_value", e.target.value)} placeholder="0" className="font-mono" />
                    </Field>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CHIPS.map((c) => (
                    <button key={c} type="button" data-testid={`amount-chip-${c}`} onClick={() => set("amount", String(c))} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-600 transition-[border-color,color,transform] duration-150 hover:scale-[1.03] hover:border-teal hover:text-teal">
                      {inr(c)}
                    </button>
                  ))}
                </div>

                {(has("buyer_turnover") || has("declaration") || has("lower_cert") || has("dtaa")) && (
                  <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    {has("buyer_turnover") && (
                      <Toggle id="switch-buyer-turnover" checked={form.buyer_turnover_above_10cr} onChange={(v) => set("buyer_turnover_above_10cr", v)} label="My turnover exceeded ₹10 crore last year" hint="Required for TDS on purchase of goods" />
                    )}
                    {has("declaration") && (
                      <Toggle id="switch-declaration" checked={form.declaration_submitted} onChange={(v) => set("declaration_submitted", v)} label="Payee gave a no-deduction declaration" hint="Erstwhile Form 15G / 15H — Section 393(6)" />
                    )}
                    {has("lower_cert") && (
                      <div className="space-y-2">
                        <Toggle id="switch-lower-cert" checked={form.use_lower_cert} onChange={(v) => set("use_lower_cert", v)} label="Payee holds a lower/nil deduction certificate" hint="Issued under Section 395" />
                        {form.use_lower_cert && (
                          <Input data-testid="input-lower-cert-rate" type="number" min={0} max={100} step="0.01" value={form.lower_cert_rate} onChange={(e) => set("lower_cert_rate", e.target.value)} placeholder="Certificate rate %" className="font-mono" />
                        )}
                      </div>
                    )}
                    {has("dtaa") && (
                      <div className="space-y-2">
                        <Toggle id="switch-trc" checked={form.trc_form10f} onChange={(v) => set("trc_form10f", v)} label="Payee gave TRC + Form 10F" hint="Allows the tax treaty (DTAA) rate" />
                        {form.trc_form10f && (
                          <Input data-testid="input-dtaa-rate" type="number" min={0} max={100} step="0.01" value={form.dtaa_rate} onChange={(e) => set("dtaa_rate", e.target.value)} placeholder="DTAA rate %" className="font-mono" />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Step>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={check.isPending} data-testid="btn-calculate-tds" className="h-11 px-6 text-sm font-semibold transition-transform duration-150 active:scale-[0.98]">
                <Calculator className="size-4" /> {check.isPending ? "Checking…" : "Check TDS applicability"}
              </Button>
              <Button type="button" variant="ghost" size="lg" onClick={reset} data-testid="btn-reset-form" className="h-11">
                <RotateCcw className="size-4" /> Reset
              </Button>
              <p className="text-xs text-slate-500">Each check is shared with your tax advisor for review.</p>
            </div>
          </form>

          <aside ref={resultRef} className="scroll-mt-20 space-y-4 lg:sticky lg:top-24 lg:col-span-5">
            {result ? (
              <ResultCard check={result} />
            ) : (
              <div data-testid="result-empty-state" className="relative overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white p-8">
                <div className="absolute inset-x-0 top-0 h-px overflow-hidden">
                  <div className="h-full w-1/2 animate-scan bg-gradient-to-r from-transparent via-teal to-transparent" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Your result</p>
                <p className="mt-3 font-heading text-2xl font-semibold tracking-tight text-slate-900">Fill in the transaction to see if TDS applies.</p>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
                  {["Section under the Income-tax Act, 2025", "Threshold test with your yearly total", "Rate, TDS amount and net payable", "Deposit and filing deadlines"].map((x) => (
                    <li key={x} className="flex items-center gap-2.5"><span className="size-1.5 rounded-full bg-teal" />{x}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="no-print px-1 text-xs leading-relaxed text-slate-400">
              Guidance based on Sections 392–398 of the Income-tax Act, 2025 and Income-tax Rules, 2026. Surcharge, special
              exemptions and notifications can change the outcome — confirm with your advisor before acting.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}