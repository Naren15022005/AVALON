"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { WalletBalance } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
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
  { href: "/leaderboard", label: "Ranking" },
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
    <div
      className="sticky top-0 z-40 backdrop-blur-xl"
      style={{ background: "var(--header-bg)", borderBottom: "1px solid var(--border)" }}
    >
      <div className="mx-auto flex max-w-[1320px] items-center gap-6 px-6 py-3.5">
        {/* Logo */}
        <Link href="/" className="flex flex-shrink-0 items-center gap-2.5">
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
          <span className="font-display text-[22px] tracking-[4px] text-text">
            AVALON
          </span>
        </Link>

        {/* Nav pills */}
        {!loading && user && (
          <nav className="ml-2 flex flex-1 gap-1 overflow-x-auto">
            {NAV.filter((n) => !n.adminOnly || user.role === "ADMIN").map((n) => {
              const active =
                n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className="whitespace-nowrap rounded-[10px] px-3.5 py-2 text-[13.5px] font-medium transition-colors"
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

        <div className="ml-auto flex flex-shrink-0 items-center gap-2">
          {/* Switch de tema */}
          <button
            onClick={toggle}
            title={theme === "dark" ? "Tema claro" : "Tema oscuro"}
            className="flex h-9 w-9 items-center justify-center rounded-[11px]"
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

          {!loading && user ? (
            <>
              {balance && (
                <>
                  <CurrencyChip kind="gemas" value={balance.gemasBalance} />
                  <CurrencyChip kind="coronas" value={balance.coronasBalance} />
                </>
              )}
              <Link
                href={`/u/${user.username}`}
                title={user.username}
                className="flex h-9 w-9 items-center justify-center rounded-full font-display text-[15px]"
                style={{
                  background: "linear-gradient(135deg, var(--surface-2), var(--surface))",
                  border: "1px solid var(--border)",
                  color: "var(--accent)",
                }}
              >
                {user.username.charAt(0).toUpperCase()}
              </Link>
              <button
                onClick={logout}
                className="rounded-[10px] px-3 py-2 text-[13px] font-medium text-muted hover:text-text"
              >
                Salir
              </button>
            </>
          ) : (
            !loading && (
              <Link
                href="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-accent"
                style={{ border: "1px solid var(--accent-border)" }}
              >
                Entrar
              </Link>
            )
          )}
        </div>
      </div>
    </div>
  );
}
