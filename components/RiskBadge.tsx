interface RiskBadgeProps {
  score: number;
  label: string;
}

export default function RiskBadge({ score, label }: RiskBadgeProps) {
  const color =
    score >= 70
      ? "border-forest/20 bg-forest/10 text-forest"
      : score >= 40
        ? "border-gold-dark/30 bg-gold/15 text-gold-dark"
        : "border-red-700/25 bg-red-700/10 text-red-800";
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${color}`}
      title={`Risk score ${score} out of 100. Higher is safer.`}
    >
      {score} - {label}
    </span>
  );
}
