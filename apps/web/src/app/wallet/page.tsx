"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  CashoutDto,
  CheckoutResponse,
  KycStatusDto,
  WalletBalance,
} from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Button, Card, Input } from "@/components/ui";

const GEM_PACKS = [100, 500, 1000, 5000];

export default function WalletPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [kyc, setKyc] = useState<KycStatusDto | null>(null);
  const [cashouts, setCashouts] = useState<CashoutDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [bal, k, co] = await Promise.all([
      apiFetch<WalletBalance>("/wallet/balance"),
      apiFetch<KycStatusDto>("/kyc/status"),
      apiFetch<CashoutDto[]>("/cashout/me"),
    ]);
    setBalance(bal);
    setKyc(k);
    setCashouts(co);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function buyGemas(gemas: number) {
    setMsg(null);
    setError(null);
    try {
      const res = await apiFetch<CheckoutResponse>("/payments/gemas/checkout", {
        method: "POST",
        body: JSON.stringify({ gemasAmount: gemas }),
      });
      // En producción se redirige al checkout del PSP; aquí mostramos la URL.
      setMsg(
        `Checkout creado (${(res.priceFiatCents / 100).toFixed(2)} USD). Completa el pago en el PSP: ${res.checkoutUrl}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  }

  async function submitKyc() {
    await apiFetch("/kyc/submit", { method: "POST" });
    await load();
  }

  async function requestCashout() {
    setError(null);
    try {
      await apiFetch("/cashout", {
        method: "POST",
        body: JSON.stringify({ amountCoronas: parseInt(amount, 10) }),
      });
      setAmount("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando wallet…</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Mi Wallet</h1>

      {/* Balances separados */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <p className="text-xs text-faint">Gemas (se compran)</p>
          <p className="text-3xl font-black text-amber-400">
            💎 {balance?.gemasBalance ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-faint">Coronas (se cobran)</p>
          <p className="text-3xl font-black text-fuchsia-400">
            👑 {balance?.coronasBalance ?? 0}
          </p>
        </Card>
      </div>

      {msg && <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">{msg}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {/* Comprar Gemas */}
      <Card>
        <h2 className="mb-3 font-semibold">Comprar Gemas</h2>
        <div className="flex flex-wrap gap-2">
          {GEM_PACKS.map((g) => (
            <Button key={g} variant="outline" onClick={() => buyGemas(g)}>
              💎 {g}
            </Button>
          ))}
        </div>
      </Card>

      {/* KYC + Retiro de Coronas */}
      <Card>
        <h2 className="mb-3 font-semibold">Retirar Coronas</h2>
        {kyc?.kycStatus !== "VERIFIED" ? (
          <div>
            <p className="mb-3 text-sm text-muted">
              Estado KYC:{" "}
              <span className="font-semibold text-text">
                {kyc?.kycStatus}
              </span>
              . Debes verificar tu identidad antes de retirar.
            </p>
            {kyc?.kycStatus === "NONE" || kyc?.kycStatus === "REJECTED" ? (
              <Button onClick={submitKyc}>Enviar verificación KYC</Button>
            ) : (
              <p className="text-sm text-amber-300">
                Verificación en revisión…
              </p>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <Input
              type="number"
              placeholder="Coronas a retirar"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Button onClick={requestCashout} disabled={!amount}>
              Solicitar retiro
            </Button>
          </div>
        )}
      </Card>

      {/* Historial de cashouts */}
      {cashouts.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Mis retiros</h2>
          <div className="space-y-2 text-sm">
            {cashouts.map((c) => (
              <div
                key={c.id}
                className="flex justify-between border-b border-[color:var(--border)] pb-2"
              >
                <span>👑 {c.amountCoronas} → ${(c.amountFiatCents / 100).toFixed(2)}</span>
                <span className="text-muted">{c.status}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
