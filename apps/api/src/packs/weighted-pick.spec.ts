import { weightedPick } from "./weighted-pick";

describe("weightedPick", () => {
  const items = [
    { id: "a", weight: 60 },
    { id: "b", weight: 30 },
    { id: "c", weight: 10 },
  ];

  it("elige según el tramo del peso acumulado (RNG determinista)", () => {
    // total = 100. Tramos: a=[0,60), b=[60,90), c=[90,100).
    expect(weightedPick(items, () => 0.0).id).toBe("a"); // roll 0
    expect(weightedPick(items, () => 0.5).id).toBe("a"); // roll 50
    expect(weightedPick(items, () => 0.7).id).toBe("b"); // roll 70
    expect(weightedPick(items, () => 0.95).id).toBe("c"); // roll 95
  });

  it("respeta la distribución aproximada en muchas muestras", () => {
    let seed = 1;
    const rng = () => {
      // RNG pseudoaleatorio determinista (LCG).
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
    const N = 30000;
    for (let i = 0; i < N; i++) counts[weightedPick(items, rng).id]++;
    // a≈60%, b≈30%, c≈10% con margen amplio.
    expect(counts.a / N).toBeGreaterThan(0.55);
    expect(counts.a / N).toBeLessThan(0.65);
    expect(counts.c / N).toBeLessThan(0.15);
  });

  it("lanza si no hay candidatas", () => {
    expect(() => weightedPick([])).toThrow();
  });
});
