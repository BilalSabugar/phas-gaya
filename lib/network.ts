import { LINKING, type Case, type EvidenceKind, type NetCase } from "./types";

const id = (kind: EvidenceKind, value: string) => ({ kind, value });

/** Invented cases. The numbers, handles and domains can't belong to anyone real. */
export const SAMPLE_CASES: NetCase[] = [
  { id: "S-101", title: "Digital arrest, fake police", sample: true, ids: [id("phone", "5550142210"), id("upi", "clearance.desk@samplepay"), id("bank_account", "000123450077")] },
  { id: "S-102", title: "Parcel with illegal items", sample: true, ids: [id("phone", "5550142210"), id("upi", "parcel.release@samplepay")] },
  { id: "S-103", title: "Digital arrest, fake court", sample: true, ids: [id("phone", "5550177310"), id("bank_account", "000123450077")] },
  { id: "S-104", title: "Bank KYC expiry", sample: true, ids: [id("link", "bharat-bank-kyc.example"), id("upi", "kyc.update@samplepay"), id("phone", "5550118845")] },
  { id: "S-105", title: "Card reward points", sample: true, ids: [id("link", "bharat-bank-kyc.example"), id("phone", "5550118846")] },
  { id: "S-106", title: "SIM block warning", sample: true, ids: [id("phone", "5550118846"), id("upi", "kyc.update@samplepay")] },
  { id: "S-107", title: "Electricity cut tonight", sample: true, ids: [id("phone", "5550166021"), id("upi", "bijli.bill@demobank")] },
  { id: "S-108", title: "Gas connection cut", sample: true, ids: [id("phone", "5550166021"), id("link", "bill-update-now.example")] },
  { id: "S-109", title: "Lottery winner fee", sample: true, ids: [id("upi", "lucky.draw@demobank"), id("phone", "5550133404")] },
  { id: "S-110", title: "Work from home deposit", sample: true, ids: [id("link", "easy-task-jobs.example"), id("upi", "task.wallet@demobank")] },
];

export const toNet = (c: Case): NetCase => ({
  id: c.id, title: c.title,
  ids: c.evidence.filter((e) => LINKING.includes(e.kind)).map(({ kind, value }) => ({ kind, value })),
});

/** Real cases are only ever compared with other real cases, never with samples or practice runs. */
export function comparable(c: Pick<Case, "id" | "mode">, all: Case[]): NetCase[] {
  const others = all.filter((x) => x.id !== c.id);
  return c.mode === "real" ? others.filter((x) => x.mode === "real").map(toNet) : [...SAMPLE_CASES, ...others.filter((x) => x.mode !== "real").map(toNet)];
}

export const matches = (kind: EvidenceKind, value: string, cases: NetCase[], self?: string) =>
  cases.filter((c) => c.id !== self && c.ids.some((i) => i.kind === kind && i.value === value));

/** Groups of cases joined, directly or through others, by shared identifiers. */
export function rings(cases: NetCase[]): { cases: NetCase[]; shared: { kind: EvidenceKind; value: string; count: number }[] }[] {
  const parent = new Map(cases.map((c) => [c.id, c.id]));
  const find = (x: string): string => { while (parent.get(x) !== x) x = parent.get(x)!; return x; };
  const seen = new Map<string, { kind: EvidenceKind; value: string; cases: string[] }>();
  for (const c of cases) for (const i of c.ids) {
    const key = `${i.kind}:${i.value}`;
    const s = seen.get(key);
    if (!s) seen.set(key, { ...i, cases: [c.id] });
    else if (!s.cases.includes(c.id)) { parent.set(find(c.id), find(s.cases[0])); s.cases.push(c.id); }
  }
  const groups = new Map<string, NetCase[]>();
  for (const c of cases) groups.set(find(c.id), [...(groups.get(find(c.id)) ?? []), c]);
  return [...groups.entries()].filter(([, g]) => g.length > 1).map(([root, g]) => ({
    cases: g,
    shared: [...seen.values()].filter((s) => s.cases.length > 1 && find(s.cases[0]) === root)
      .map((s) => ({ kind: s.kind, value: s.value, count: s.cases.length })).sort((a, b) => b.count - a.count),
  })).sort((a, b) => b.cases.length - a.cases.length);
}
