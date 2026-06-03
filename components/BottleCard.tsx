type Bottle = {
  id: string;
  liquor: string;
  customer: string;
  shop: string;
  remaining: number;
  kept: string;
  expires: string;
  daysLeft: number;
  accent: "whisky" | "gin" | "tequila" | "cognac" | "vodka" | "rum";
};

type BottleCardProps = {
  bottle: Bottle;
};

const accents: Record<string, [string, string]> = {
  whisky:  ["#F5A623", "#8B4A12"],
  gin:     ["#9EE0D8", "#2A6B7E"],
  tequila: ["#E8D17A", "#7A5C18"],
  cognac:  ["#D77A3A", "#5A2A12"],
  vodka:   ["#E6E0F0", "#4A4060"],
  rum:     ["#C66B2C", "#3E1A0A"],
};

export default function BottleCard({ bottle }: BottleCardProps) {
  const { id, liquor, customer, shop, remaining, kept, expires, daysLeft, accent } = bottle;
  const [c1, c2] = accents[accent] ?? accents.whisky;
  const isEmpty  = remaining <= 0;
  const isWarn   = !isEmpty && daysLeft <= 7;
  const isExpired = daysLeft < 0;

  const liquidTop = 178 - (remaining / 100) * 156;

  return (
    <div style={{
      display: "flex",
      gap: 16,
      background: "linear-gradient(180deg,#1A1326 0%,#15101F 100%)",
      border: "1px solid var(--line)",
      borderRadius: 20,
      padding: 16,
    }}>
      {/* ボトルSVG */}
      <svg viewBox="0 0 70 180" width={62} height={160}>
        <defs>
          <clipPath id={`clip-${id}`}>
            <path d="M27 0 h16 v22 c0 4 2 6 5 9 c8 8 12 16 12 28 v107 c0 8 -4 12 -12 12 H22 c-8 0 -12 -4 -12 -12 V59 c0 -12 4 -20 12 -28 c3 -3 5 -5 5 -9 z" />
          </clipPath>
          <linearGradient id={`liq-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={c1} stopOpacity={0.95} />
            <stop offset="100%" stopColor={c2} stopOpacity={1} />
          </linearGradient>
        </defs>

        <path
          d="M27 0 h16 v22 c0 4 2 6 5 9 c8 8 12 16 12 28 v107 c0 8 -4 12 -12 12 H22 c-8 0 -12 -4 -12 -12 V59 c0 -12 4 -20 12 -28 c3 -3 5 -5 5 -9 z"
          fill="rgba(240,234,224,0.04)"
          stroke="rgba(240,234,224,0.18)"
          strokeWidth={0.8}
        />

        {!isEmpty && (
          <g clipPath={`url(#clip-${id})`}>
            <rect x={0} y={liquidTop} width={70} height={180} fill={`url(#liq-${id})`} />
            <rect x={14} y={60} width={3} height={100} rx={2} fill="rgba(255,255,255,0.15)" />
          </g>
        )}

        <rect x={26} y={-2} width={18} height={6} rx={1}
          fill={isEmpty ? "#3a3344" : "#2A1F12"}
          stroke="rgba(245,166,35,0.4)"
          strokeWidth={0.5}
        />
      </svg>

      {/* 情報エリア */}
      <div style={{ flex: 1 }}>
        <div style={{ marginBottom: 6 }}>
          {isExpired ? (
            <span style={tagStyle("warn")}>期限切れ</span>
          ) : isWarn ? (
            <span style={tagStyle("warn")}>あと{daysLeft}日</span>
          ) : isEmpty ? (
            <span style={tagStyle("empty")}>空ボトル</span>
          ) : (
            <span style={tagStyle("default")}>{shop}</span>
          )}
        </div>

        <h3 className="serif" style={{ fontSize: 18, marginBottom: 2, color: "var(--cream)" }}>
          {liquor}
        </h3>
        {customer && customer !== "—" && (
          <p style={{ fontSize: 13, color: "var(--cream-dim)", marginBottom: 12 }}>
            {customer} さま
          </p>
        )}

        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span className="eyebrow">残量</span>
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              {remaining}<span style={{ fontSize: 11, color: "var(--cream-dim)" }}>%</span>
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: "var(--bg-soft)", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              width: `${Math.max(remaining, isEmpty ? 0 : 4)}%`,
              borderRadius: 99,
              background: isEmpty
                ? "linear-gradient(90deg,#3a3344,#2a2535)"
                : `linear-gradient(90deg,${c2},${c1})`,
              transition: "width 0.6s ease",
            }} />
          </div>
        </div>
       <div style={{
          background: isExpired ? "rgba(255,159,170,0.06)" : isWarn ? "rgba(255,159,170,0.06)" : "rgba(245,166,35,0.06)",
          border: `1px solid ${isExpired || isWarn ? "rgba(255,159,170,0.25)" : "rgba(245,166,35,0.2)"}`,
          borderRadius: 12, padding: "10px 14px", marginBottom: 10,
        }}>
          <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4 }}>期限まで</div>
          <div style={{
            fontSize: 28, fontWeight: 700,
            color: isExpired ? "var(--error)" : isWarn ? "var(--error)" : "var(--gold)",
            lineHeight: 1,
          }}>
            {isExpired ? "期限切れ" : `あと ${daysLeft} 日`}
          </div>
        </div>

        {/* 日付 */}
        <div style={{ display: "flex", gap: 12, fontSize: 13 }}>
          <div>
            <div style={{ color: "var(--muted)", marginBottom: 2, fontSize: 11 }}>キープ日</div>
            <div style={{ color: "var(--cream)", fontWeight: 600 }}>{kept}</div>
          </div>
          <div style={{ width: 1, background: "var(--line)" }} />
          <div>
            <div style={{ color: "var(--muted)", marginBottom: 2, fontSize: 11 }}>期限</div>
            <div style={{ color: isWarn || isExpired ? "var(--error)" : "var(--cream)", fontWeight: 600 }}>
              {expires}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function tagStyle(type: "warn" | "empty" | "default") {
  const base = {
    display: "inline-flex",
    alignItems: "center",
    height: 22,
    padding: "0 8px",
    fontSize: 10,
    letterSpacing: "0.1em",
    textTransform: "uppercase" as const,
    borderRadius: 99,
    border: "1px solid",
    fontFamily: "monospace",
  };
  if (type === "warn")  return { ...base, background: "rgba(255,159,170,0.08)", color: "var(--error)",    borderColor: "rgba(255,159,170,0.25)" };
  if (type === "empty") return { ...base, background: "rgba(107,100,120,0.10)", color: "var(--muted)",    borderColor: "var(--line)" };
  return                       { ...base, background: "rgba(240,234,224,0.06)", color: "var(--cream-dim)", borderColor: "var(--line)" };
}