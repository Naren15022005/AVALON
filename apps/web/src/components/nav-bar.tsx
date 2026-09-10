"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { WalletBalance } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { apiFetch } from "@/lib/api";
import { CurrencyChip } from "./ui";

interface NavItem {
  href: string;
  label: string;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { href: "/", label: "Descubrir" },
  { href: "/trades", label: "Intercambios" },
  { href: "/marketplace", label: "Mercado" },
  { href: "/store", label: "Tienda" },
  { href: "/studio", label: "Studio" },
  { href: "/wallet", label: "Wallet" },
  { href: "/moderation", label: "Moderación", adminOnly: true },
];

export function NavBar() {
  const { user, logout, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const [balance, setBalance] = useState<WalletBalance | null>(null);

  useEffect(() => {
    if (!user) {
      setBalance(null);
      return;
    }
    apiFetch<WalletBalance>("/wallet/balance")
      .then(setBalance)
      .catch(() => {});
  }, [user, pathname]);

  return (
    <aside
      className="sticky top-0 flex h-screen w-[236px] flex-shrink-0 flex-col"
      style={{ background: "var(--header-bg)", borderRight: "1px solid var(--border)", backdropFilter: "blur(18px)" }}
    >
      {/* Logo */}
      <Link href="/" className="flex flex-shrink-0 items-center gap-2.5 px-5 py-5">
        <span
          className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px]"
          style={{ background: "var(--accent-grad)", boxShadow: "var(--sh-sm)" }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2l2.4 6.5L21 9l-5 4.2L17.6 20 12 16.4 6.4 20 8 13.2 3 9l6.6-.5L12 2z"
              fill="var(--on-accent)"
            />
          </svg>
        </span>
        <span className="font-display text-[22px] tracking-[4px] text-text">AVALON</span>
      </Link>

      {/* Nav vertical */}
      {!loading && user && (
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
          {NAV.filter((n) => !n.adminOnly || user.role === "ADMIN").map((n) => {
            const active =
              n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-[10px] px-3.5 py-2.5 text-[14px] font-medium transition-colors"
                style={{
                  background: active ? "var(--accent-soft)" : "transparent",
                  color: active ? "var(--accent)" : "var(--muted)",
                }}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      )}

      {!loading && !user && <div className="flex-1" />}

      {/* Pie: monedas + tema + cuenta */}
      <div
        className="flex flex-shrink-0 flex-col gap-3 px-4 py-4"
        style={{ borderTop: "1px solid var(--border)" }}
      >
        {!loading && user ? (
          <>
            {balance && (
              <div className="flex flex-col gap-2">
                <CurrencyChip kind="gemas" value={balance.gemasBalance} />
                <CurrencyChip kind="coronas" value={balance.coronasBalance} />
              </div>
            )}
            <div className="flex items-center gap-2">
              <Link
                href={`/u/${user.username}`}
                title={user.username}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full font-display text-[15px]"
                style={{
                  background: "linear-gradient(135deg, var(--surface-2), var(--surface))",
                  border: "1px solid var(--border)",
                  color: "var(--accent)",
                }}
              >
                {user.username.charAt(0).toUpperCase()}
              </Link>
              <span className="flex-1 truncate text-[13px] text-muted">{user.username}</span>
              <button
                onClick={toggle}
                title={theme === "dark" ? "Tema claro" : "Tema oscuro"}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[11px]"
                style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
              >
                {theme === "dark" ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="4.5" stroke="var(--muted)" strokeWidth="1.6" />
                    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" stroke="var(--muted)" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
            <button
              onClick={logout}
              className="rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-muted hover:text-text"
            >
              Salir
            </button>
          </>
        ) : (
          !loading && (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="flex-1 rounded-xl px-4 py-2 text-center text-sm font-semibold text-accent"
                style={{ border: "1px solid var(--accent-border)" }}
              >
                Entrar
              </Link>
              <button
                onClick={toggle}
                title={theme === "dark" ? "Tema claro" : "Tema oscuro"}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[11px]"
                style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
              >
                {theme === "dark" ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="4.5" stroke="var(--muted)" strokeWidth="1.6" />
                    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" stroke="var(--muted)" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
          )
        )}
      </div>
    </aside>
  );
}
