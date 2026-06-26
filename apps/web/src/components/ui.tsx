"use client";

import { cn } from "@/lib/utils";

/** Primitivos de UI con el sistema de diseño de Avalon (tokens por tema). */

export function Button({
  className,
  variant = "primary",
  style,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-transform disabled:cursor-not-allowed disabled:opacity-50 active:scale-[.98]";
  if (variant === "primary") {
    return (
      <button
        className={cn(base, "text-[color:var(--on-accent)]", className)}
        style={{ background: "var(--accent-grad)", boxShadow: "var(--sh-md)", ...style }}
        {...props}
      />
    );
  }
  if (variant === "outline") {
    return (
      <button
        className={cn(base, "bg-transparent text-accent", className)}
        style={{ border: "1px solid var(--accent-border)", ...style }}
        {...props}
      />
    );
  }
  return (
    <button
      className={cn(base, "bg-transparent text-muted hover:text-text", className)}
      style={style}
      {...props}
    />
  );
}

export function Input({
  className,
  style,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-[10px] px-3.5 py-2.5 text-sm text-text outline-none placeholder:text-faint",
        className,
      )}
      style={{
        background: "var(--surface-2)",
        border: "1px solid var(--border)",
        ...style,
      }}
      {...props}
    />
  );
}

export function Card({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-2xl p-5", className)}
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        boxShadow: "var(--sh-sm)",
        ...style,
      }}
      {...props}
    />
  );
}

export function ProgressBar({
  value,
  max,
  className,
}: {
  value: number;
  max: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-text">
          <b className="font-semibold">{value}</b>
          <span className="text-faint">/{max} estampillas</span>
        </span>
        <span className="font-display text-lg text-accent">{pct}%</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-md"
        style={{ background: "var(--surface-2)" }}
      >
        <div
          className="av-shimmer h-full rounded-md"
          style={{
            width: `${pct}%`,
            background:
              "linear-gradient(90deg, var(--accent-deep), var(--accent), var(--accent-deep))",
          }}
        />
      </div>
    </div>
  );
}

/** Chip de moneda del header (Gemas en teal, Coronas en oro). */
export function CurrencyChip({
  kind,
  value,
}: {
  kind: "gemas" | "coronas";
  value: number | string;
}) {
  const isGem = kind === "gemas";
  return (
    <div
      className="flex items-center gap-1.5 rounded-[11px] px-3 py-1.5"
      style={{
        background: isGem ? "var(--teal-soft)" : "var(--accent-soft)",
        border: `1px solid ${isGem ? "var(--teal-border)" : "var(--accent-border)"}`,
      }}
    >
      {isGem ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
          <path d="M12 2l8 7-8 13L4 9l8-7z" fill="var(--teal)" opacity=".25" />
          <path d="M12 2l8 7-8 13L4 9l8-7z" stroke="var(--teal)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
          <path d="M4 8l3.5 3L12 5l4.5 6L20 8l-1.5 9h-13L4 8z" fill="var(--accent)" opacity=".2" />
          <path d="M4 8l3.5 3L12 5l4.5 6L20 8l-1.5 9h-13L4 8z" stroke="var(--accent)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
      <span
        className="text-sm font-semibold tabular-nums"
        style={{ color: isGem ? "var(--teal)" : "var(--accent)" }}
      >
        {value}
      </span>
    </div>
  );
}
