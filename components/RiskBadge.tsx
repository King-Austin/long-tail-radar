interface RiskBadgeProps {
  score: number;
  label: string;
}

export default function RiskBadge({ score, label }: RiskBadgeProps) {
  const color =
    score >= 70
      ? "bg-emerald-500/20 text-emerald-300"
      : score >= 40
        ? "bg-amber-500/20 text-amber-300"
        : "bg-red-500/20 text-red-300";
  return (
    <span className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${color}`} title={`Risk score ${score} out of 100. Higher is safer.`}>
      {score} - {label}
    </span>
  );
}
