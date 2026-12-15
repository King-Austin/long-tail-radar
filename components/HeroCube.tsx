import CubeVideo from "./CubeVideo";

const LABELS = [
  { text: "Onchain price", pos: "left-0 top-3", line: "after" },
  { text: "Liquidity", pos: "right-0 top-1/3", line: "before" },
  { text: "Risk score", pos: "bottom-8 left-0", line: "after" },
] as const;

export default function HeroCube() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]" aria-hidden="true">
      <div className="absolute inset-10 opacity-90 mix-blend-screen [filter:brightness(3)]">
        <CubeVideo className="aspect-square" />
      </div>
      {LABELS.map((label) => (
        <span
          key={label.text}
          className={`absolute ${label.pos} flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-taupe`}
        >
          {label.line === "before" && <span className="h-px w-8 bg-sand" />}
          {label.text}
          {label.line === "after" && <span className="h-px w-8 bg-sand" />}
        </span>
      ))}
    </div>
  );
}
