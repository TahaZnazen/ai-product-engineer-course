/** A payment endpoint, with or without idempotency keys. tests/backend.test.ts checks what the part "Idempotency" says about it. */
export type Payment = { id: number; amount: string };
export function payments(keys: boolean) {
  const rows: Payment[] = [];
  const responses = new Map<string, Payment>();
  return {
    rows: () => [...rows],
    post(key: string): Payment {
      const stored = keys ? responses.get(key) : undefined;
      if (stored) return stored;
      const p = { id: rows.length + 1, amount: "€120.00" };
      rows.push(p);
      responses.set(key, p);
      return p;
    },
  };
}
