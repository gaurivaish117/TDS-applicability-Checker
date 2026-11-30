import { Link, NavLink } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { to: "/", label: "Checker", testid: "nav-checker-tab" },
  { to: "/rules", label: "Rate chart", testid: "nav-rules-tab" },
  { to: "/admin", label: "Advisor", testid: "nav-admin-tab" },
];

export default function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" data-testid="brand-logo-link" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-md bg-ink text-teal-300">
            <ShieldCheck className="size-4.5" strokeWidth={2.2} />
          </span>
          <span className="font-heading text-lg font-semibold tracking-tight text-slate-900">
            TDS<span className="text-teal">Check</span>
          </span>
          <span className="hidden rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-slate-500 sm:inline">
            IT ACT 2025
          </span>
        </Link>
        <nav className="flex items-center gap-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              data-testid={link.testid}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200",
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
