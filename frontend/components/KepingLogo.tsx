type Props = {
  size?: number;
  color?: string;
};

// ボトル形のビックリマーク
function BottleExclaim({ size = 28, color = "currentColor" }: Props) {
  return (
    <svg
      viewBox="0 0 22 52"
      width={size * 0.45}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* ボトル本体（!の縦棒） */}
      <path
        d="M8 0 h6 v7 c0 2 3 4 5 7 v22 c0 5 -4 8 -8 8 s-8 -3 -8 -8 V14 c2 -3 5 -5 5 -7 V0 z"
        fill={color}
      />
      {/* ドット（!の点） */}
      <circle cx="11" cy="48" r="3.5" fill={color} />
    </svg>
  );
}

export default function KepingLogo({ size = 28, color = "var(--cream)" }: Props) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        gap: 1,
        color,
        fontFamily: "var(--serif)",
        fontSize: size,
        fontWeight: 400,
        letterSpacing: "-0.01em",
        lineHeight: 1,
      }}
    >
      Keping
      <BottleExclaim size={size} color={color} />
    </span>
  );
}
