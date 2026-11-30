import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, LockKeyhole, LogOut, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ResultCard from "@/components/ResultCard";
import SiteHeader from "@/components/SiteHeader";
import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api";
import { fmtDateTime, inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PAYEE_LABELS, PAYER_LABELS, STATUS_LABELS, type AdminSession, type AdminStats, type CheckStatus, type TdsCheck } from "@/lib/types";

const STATUS_CHIP: Record<CheckStatus, string> = {
  applicable: "bg-rose-100 text-rose-800 border-rose-200",
  not_applicable: "bg-emerald-100 text-emerald-800 border-emerald-200",
  review: "bg-amber-100 text-amber-800 border-amber-200",
};
const STATUS_FILTER: Record<string, string> = { all: "All results", ...STATUS_LABELS };

function PinGate() {
  const qc = useQueryClient();
  const [pin, setPin] = useState("");

  const login = useMutation({
    mutationFn: () => apiPost<AdminSession>("/admin/login", { pin }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Welcome back");
    },
    onError: (e) => {
      setPin("");
      toast.error(e instanceof ApiError && e.status === 401 ? "Incorrect PIN" : "Could not sign in. Try again.");
    },
  });

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Advisor area</p>
        <h1 className="mt-3 font-heading text-4xl font-semibold tracking-tight text-slate-900">
          Every client check, in one audit trail.
        </h1>
        <p className="mt-4 text-slate-600">
          Review what your clients asked, the section and rate the checker applied, and follow up on high-value or
          review-flagged transactions.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pin.trim()) login.mutate();
        }}
        className="animate-rise rounded-xl border border-slate-200 bg-white p-6 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.25)]"
        data-testid="admin-pin-form"
      >
        <span className="grid size-10 place-items-center rounded-lg bg-ink text-teal-300">
          <LockKeyhole className="size-5" />
        </span>
        <h2 className="mt-4 font-heading text-xl font-semibold text-slate-900">Enter advisor PIN</h2>
        <Input
          data-testid="admin-pin-input"
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="••••"
          className="mt-4 h-12 text-center font-mono text-xl tracking-[0.5em]"
        />
        <Button type="submit" data-testid="admin-pin-submit-button" disabled={login.isPending} className="mt-4 h-11 w-full font-semibold">
          {login.isPending ? "Verifying…" : "Unlock dashboard"}
        </Button>
      </form>
    </div>
  );
}

function toCsv(rows: TdsCheck[]): string {
  const head = [
    "Date", "Client", "Contact", "Nature", "Payer", "Payee", "Residency", "PAN",
    "Amount", "Status", "Section", "Old section", "Rate %", "TDS", "Net payable", "Deposit due",
  ];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((c) =>
    [
      fmtDateTime(c.created_at), c.client_name, c.client_contact, c.result.nature_label,
      PAYER_LABELS[c.input.payer_type], PAYEE_LABELS[c.input.payee_type],
      c.input.payee_residency, c.input.pan_available ? "Yes" : "No", c.input.amount,
      STATUS_LABELS[c.result.status], c.result.section_2025, c.result.old_section,
      c.result.rate_percent, c.result.tds_amount, c.result.net_payable, c.result.deposit_due_date ?? "",
    ].map(esc).join(","),
  );
  return [head.map(esc).join(","), ...lines].join("\n");
}

function Dashboard() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<TdsCheck | null>(null);

  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (status !== "all") params.set("status", status);
  const qs = params.toString();

  const statsQ = useQuery({ queryKey: ["admin", "stats"], queryFn: () => apiGet<AdminStats>("/admin/stats") });
  const checksQ = useQuery({
    queryKey: ["admin", "checks", qs],
    queryFn: () => apiGet<TdsCheck[]>(`/admin/checks${qs ? `?${qs}` : ""}`),
  });
  const checks = checksQ.data ?? [];
  const s = statsQ.data;

  const logout = useMutation({
    mutationFn: () => apiPost<AdminSession>("/admin/logout"),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["admin"] });
      qc.invalidateQueries({ queryKey: ["admin-session"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<AdminSession>(`/admin/checks/${id}`),
    onSuccess: () => {
      setSelected(null);
      toast.success("Check removed from log");
      qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: () => toast.error("Could not remove the check"),
  });

  const exportCsv = () => {
    if (!checks.length) return toast.error("Nothing to export");
    const blob = new Blob([toCsv(checks)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tds-checks-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const stats = [
    { id: "total", label: "Client checks", value: s ? String(s.total_checks) : "—", sub: s ? `${s.unique_clients} clients` : "" },
    { id: "applicable", label: "TDS applicable", value: s ? String(s.applicable) : "—", sub: s ? `${s.not_applicable} no TDS · ${s.review} review` : "" },
    { id: "tds", label: "TDS identified", value: s ? inr(s.total_tds) : "—", sub: "across all checks" },
    { id: "value", label: "Transaction value", value: s ? inr(s.total_amount) : "—", sub: "amounts entered" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Advisor dashboard</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-slate-900">Client TDS checks</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} data-testid="admin-export-csv-button">
            <Download className="size-4" /> Export CSV
          </Button>
          <Button variant="ghost" onClick={() => logout.mutate()} data-testid="admin-logout-button">
            <LogOut className="size-4" /> Lock
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-4 lg:col-span-7">
          {stats.map((x, i) => (
            <div
              key={x.id}
              data-testid={`admin-stat-${x.id}`}
              className={cn(
                "animate-rise rounded-xl border p-5",
                i === 2 ? "border-transparent bg-ink text-white" : "border-slate-200 bg-white",
              )}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <p className={cn("text-[11px] font-semibold uppercase tracking-[0.18em]", i === 2 ? "text-slate-400" : "text-slate-500")}>
                {x.label}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight">{x.value}</p>
              <p className={cn("mt-1 text-xs", i === 2 ? "text-slate-400" : "text-slate-500")}>{x.sub}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5" data-testid="admin-nature-chart">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Most checked payment types</p>
          <div className="mt-3 h-52">
            {s && s.by_nature.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.by_nature} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "#F1F5F9" }} formatter={(value: number) => [value, "Checks"]} />
                  <Bar dataKey="count" fill="#0F766E" radius={[0, 4, 4, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="grid h-full place-items-center text-sm text-slate-400">No checks yet</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            data-testid="admin-filter-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search client, section, payment…"
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={(v: string) => setStatus(v)}>
          <SelectTrigger data-testid="admin-filter-status" className="w-48">
            <SelectValue>{(v) => STATUS_FILTER[v as string]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(STATUS_FILTER).map(([k, l]) => (
              <SelectItem key={k} value={k} data-testid={`status-filter-${k}`}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="ml-auto text-sm text-slate-500" data-testid="admin-results-count">
          {checks.length} shown
        </p>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <Table data-testid="admin-audit-table">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead>When</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>Section</TableHead>
              <TableHead className="text-right">TDS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {checksQ.isError && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  Could not load checks.
                </TableCell>
              </TableRow>
            )}
            {checksQ.isSuccess && checks.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  No checks match these filters.
                </TableCell>
              </TableRow>
            )}
            {checks.map((c) => (
              <TableRow
                key={c.id}
                data-testid={`admin-row-${c.id}`}
                onClick={() => setSelected(c)}
                className="cursor-pointer transition-colors duration-150 hover:bg-teal-50/40"
              >
                <TableCell className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(c.created_at)}</TableCell>
                <TableCell>
                  <p className="font-medium text-slate-900">{c.client_name}</p>
                  {c.client_contact && <p className="text-xs text-slate-500">{c.client_contact}</p>}
                </TableCell>
                <TableCell className="max-w-56 whitespace-normal text-sm">
                  {c.result.nature_label}
                  {c.input.payee_residency === "non_resident" && <span className="ml-1 text-xs text-sky">· NR</span>}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">{inr(c.input.amount)}</TableCell>
                <TableCell>
                  <span className={cn("inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold", STATUS_CHIP[c.result.status])}>
                    {STATUS_LABELS[c.result.status]}
                  </span>
                  {c.result.higher_rate_no_pan && (
                    <span className="ml-1 rounded-full border border-purple-200 bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                      No PAN
                    </span>
                  )}
                </TableCell>
                <TableCell className="max-w-48 whitespace-normal font-mono text-xs text-slate-600">{c.result.section_2025}</TableCell>
                <TableCell className="text-right font-mono text-sm font-medium">{inr(c.result.tds_amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg" data-testid="admin-check-detail-sheet">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.client_name}</SheetTitle>
                <SheetDescription>
                  {fmtDateTime(selected.created_at)}
                  {selected.client_contact ? ` · ${selected.client_contact}` : ""}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6">
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Payer</dt>
                    <dd className="font-medium">{PAYER_LABELS[selected.input.payer_type]}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Payee</dt>
                    <dd className="font-medium">
                      {PAYEE_LABELS[selected.input.payee_type]} · {selected.input.payee_residency === "resident" ? "Resident" : "Non-resident"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">PAN furnished</dt>
                    <dd className="font-medium">{selected.input.pan_available ? "Yes" : "No"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Earlier this year</dt>
                    <dd className="font-mono font-medium">{inr(selected.input.prior_aggregate)}</dd>
                  </div>
                </dl>
                <ResultCard check={selected} compact />
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => remove.mutate(selected.id)}
                  disabled={remove.isPending}
                  data-testid="admin-delete-check-button"
                >
                  <Trash2 className="size-4" /> Remove from log
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </main>
  );
}

export default function Admin() {
  const sessionQ = useQuery({
    queryKey: ["admin-session", "admin"],
    queryFn: () => apiGet<AdminSession>("/admin/me"),
    retry: false,
  });

  const authed = sessionQ.isSuccess && sessionQ.data.authenticated && !sessionQ.isError;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      {sessionQ.isPending ? (
        <div className="py-24 text-center text-sm text-slate-400">Loading…</div>
      ) : authed ? (
        <Dashboard />
      ) : (
        <PinGate />
      )}
    </div>
  );
}
