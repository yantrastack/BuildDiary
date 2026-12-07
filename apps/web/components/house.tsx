type State = "done" | "now" | "todo";
type Stage = { position: number; status: string; progress: number };

/** Building parts bottom → top, each tied to the stage that builds it. Two parts per stage: the first fills before the second. */
const PARTS: { stage: number; half: 0 | 1; shape: React.ReactNode }[] = [
  { stage: 3, half: 0, shape: <><rect x="40" y="131" width="14" height="7" /><rect x="72" y="131" width="14" height="7" /><rect x="114" y="131" width="14" height="7" /><rect x="146" y="131" width="14" height="7" /></> },
  { stage: 3, half: 1, shape: <rect x="30" y="118" width="140" height="12" /> },
  { stage: 4, half: 0, shape: <><rect x="34" y="78" width="132" height="40" /><rect x="92" y="94" width="16" height="24" /><rect x="48" y="90" width="20" height="14" /><rect x="132" y="90" width="20" height="14" /></> },
  { stage: 4, half: 1, shape: <rect x="28" y="72" width="144" height="6" /> },
  { stage: 5, half: 0, shape: <><rect x="34" y="36" width="132" height="36" /><rect x="48" y="46" width="20" height="14" /><rect x="90" y="46" width="20" height="14" /><rect x="132" y="46" width="20" height="14" /></> },
  { stage: 5, half: 1, shape: <><rect x="28" y="30" width="144" height="6" /><rect x="128" y="10" width="38" height="20" /></> },
];

export function partState(stages: Stage[], stage: number, half: 0 | 1): State {
  const s = stages.find((x) => x.position === stage);
  if (!s) return "todo";
  const later = stages.some((x) => x.position > stage && x.status !== "todo");
  if (s.status === "done" || later) return "done";
  if (s.status !== "now") return "todo";
  if (half === 0) return s.progress >= 50 ? "done" : "now";
  return s.progress >= 50 ? "now" : "todo";
}

export function House({ stages }: { stages: Stage[] }) {
  const states = PARTS.map((p) => partState(stages, p.stage, p.half));
  const say = (s: State) => states.filter((x) => x === s).length;
  return (
    <svg viewBox="0 0 200 146" role="img" aria-label={`House drawing: ${say("done")} parts built, ${say("now")} in progress, ${say("todo")} not started`}>
      <line className="h-ground" x1="8" y1="130.5" x2="192" y2="130.5" />
      {PARTS.map((p, i) => <g key={i} className={`h-${states[i]} rise`} style={{ "--i": i } as React.CSSProperties}>{p.shape}</g>)}
      <text className="h-label" x="176" y="127">GF</text>
      <text className="h-label" x="176" y="58">FF</text>
    </svg>
  );
}
