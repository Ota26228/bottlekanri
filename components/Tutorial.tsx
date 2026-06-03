"use client";
import { useState } from "react";

export type TutorialStep = {
  title: string;
  desc: string;
  visual: React.ReactNode;
};

// ── 共通ビジュアルパーツ ──────────────────────────────────

export function TapVisual({ label, color = "gold" }: { label: string; color?: "gold" | "blue" }) {
  const c = color === "gold" ? "rgba(245,166,35" : "rgba(126,184,247";
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", height: 80 }}>
      <div style={{ background: `${c},0.12)`, border: `1px solid ${c},0.4)`, borderRadius: 12, padding: "10px 22px", fontSize: 13, color: color === "gold" ? "var(--gold)" : "rgba(126,184,247,0.9)", fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ position: "absolute", width: 28, height: 28, borderRadius: 99, background: "rgba(255,255,255,0.25)", border: "2px solid rgba(255,255,255,0.7)", animation: "tut-tap 1.6s ease-in-out infinite" }} />
    </div>
  );
}

export function SlideVisual() {
  return (
    <div style={{ padding: "0 8px", height: 80, display: "flex", alignItems: "center" }}>
      <div style={{ position: "relative", width: "100%", height: 48, borderRadius: 12, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, background: "rgba(245,166,35,0.2)", animation: "tut-slide-fill 2.2s ease-in-out infinite" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "var(--gold)", fontWeight: 600, letterSpacing: "0.04em" }}>スライドして申請  →</div>
        <div style={{ position: "absolute", top: 3, bottom: 3, width: 42, borderRadius: 9, background: "linear-gradient(180deg,#F7B344,#E0941A)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: "#1a1208", fontWeight: 700, animation: "tut-slide-handle 2.2s ease-in-out infinite" }}>→</div>
      </div>
    </div>
  );
}

export function ListSelectVisual({ items }: { items: string[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "0 4px", maxHeight: 120, overflow: "hidden" }}>
      {items.map((item, i) => (
        <div key={i} style={{ height: 36, borderRadius: 10, background: i === 1 ? "rgba(245,166,35,0.15)" : "var(--bg)", border: `1px solid ${i === 1 ? "rgba(245,166,35,0.4)" : "var(--line)"}`, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 13, color: i === 1 ? "var(--gold)" : "var(--cream-dim)", fontWeight: i === 1 ? 700 : 400, animation: i === 1 ? "tut-highlight 2s ease-in-out infinite" : "none" }}>
          {i === 1 && <span style={{ marginRight: 8, fontSize: 11 }}>✓</span>}
          {item}
        </div>
      ))}
    </div>
  );
}

export function FormVisual({ fields }: { fields: string[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "0 4px" }}>
      {fields.map((f, i) => (
        <div key={i} style={{ height: 38, borderRadius: 10, background: "var(--bg)", border: `1px solid ${i === 0 ? "rgba(245,166,35,0.4)" : "var(--line)"}`, display: "flex", alignItems: "center", padding: "0 12px", fontSize: 13, color: i === 0 ? "var(--cream)" : "var(--muted)", animation: i === 0 ? "tut-type 0.8s steps(1) infinite" : "none" }}>
          {f}{i === 0 && <span style={{ animation: "tut-cursor 1s step-start infinite" }}>|</span>}
        </div>
      ))}
    </div>
  );
}

export function RemainingSliderVisual() {
  return (
    <div style={{ padding: "0 4px", display: "flex", flexDirection: "column", gap: 10 }}>
      {/* ボトルカード風 */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 12, padding: "10px 14px" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--cream)" }}>山崎 12年</div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>〜08.15</div>
        </div>
        {/* 残量ボタン（タップアニメーション） */}
        <div style={{ background: "rgba(247,179,68,0.15)", border: "1px solid var(--gold)", borderRadius: 10, padding: "4px 10px", animation: "tut-tap 1.6s ease-in-out infinite", position: "relative" }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: "var(--cream)" }}>65%</span>
          <div style={{ position: "absolute", inset: -2, borderRadius: 12, border: "2px solid rgba(255,255,255,0.5)", animation: "tut-tap 1.6s ease-in-out infinite" }} />
        </div>
      </div>
      {/* スライダーエリア */}
      <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 12, padding: "10px 14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: "var(--cream-dim)" }}>残量を更新</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "var(--gold)", animation: "tut-count 2s ease-in-out infinite" }}>65%</span>
        </div>
        <div style={{ position: "relative", height: 6, background: "var(--bg-soft)", borderRadius: 99, overflow: "visible" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, background: "var(--gold)", borderRadius: 99, animation: "tut-bar 2s ease-in-out infinite" }} />
          <div style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", width: 16, height: 16, borderRadius: 99, background: "var(--gold)", boxShadow: "0 0 6px rgba(245,166,35,0.6)", animation: "tut-thumb 2s ease-in-out infinite" }} />
        </div>
      </div>
    </div>
  );
}

// 新UI: ボトル行（コンパクト + 量・期・削 のアイコン風ボタン）
export function BottleCardVisual({ highlight }: { highlight?: "remaining" | "expiry" | "delete" }) {
  const btn = (label: string, key: "remaining" | "expiry" | "delete", isErr = false) => {
    const active = highlight === key;
    return (
      <div style={{
        position: "relative",
        width: 36, height: 30, borderRadius: 8,
        background: isErr ? "rgba(255,159,170,0.06)" : "rgba(245,166,35,0.08)",
        border: `1px solid ${active ? "rgba(255,255,255,0.6)" : isErr ? "rgba(255,159,170,0.25)" : "rgba(245,166,35,0.25)"}`,
        color: isErr ? "var(--error)" : "var(--gold)",
        fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center",
        animation: active ? "tut-highlight 2s ease-in-out infinite" : "none",
      }}>
        {label}
        {active && <div style={{ position: "absolute", width: 26, height: 26, borderRadius: 99, background: "rgba(255,255,255,0.2)", border: "2px solid rgba(255,255,255,0.6)", animation: "tut-tap 1.6s ease-in-out infinite" }} />}
      </div>
    );
  };
  return (
    <div style={{ padding: "0 4px", width: "100%" }}>
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden" }}>
        {/* お客様ヘッダー（縮小） */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "rgba(245,166,35,0.04)", borderBottom: "1px solid var(--line)" }}>
          <span style={{ width: 20, height: 20, borderRadius: 99, background: "var(--gold)", color: "#1a1208", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>O</span>
          <span style={{ flex: 1, fontSize: 11, fontWeight: 700, color: "var(--cream)" }}>ota 様</span>
        </div>
        {/* ボトル行 */}
        <div style={{ padding: "12px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: "var(--gold)", flexShrink: 0 }} />
            <span className="serif" style={{ flex: 1, fontSize: 14, fontWeight: 700, color: "var(--cream)" }}>山崎 12年</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--cream)" }}>65<span style={{ fontSize: 9, color: "var(--cream-dim)" }}>%</span></span>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 9, fontWeight: 600, color: "var(--cream-dim)", background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 5, padding: "1px 5px" }}>あと46日</div>
              <div style={{ fontSize: 7, color: "var(--muted)", marginTop: 2 }}>08.15</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
            {btn("量", "remaining")}
            {btn("期", "expiry")}
            {btn("削", "delete", true)}
          </div>
        </div>
      </div>
    </div>
  );
}

// お客様グループ表示（新UI: 大きな1枚カード内にボトル行）
export function CustomerGroupVisual() {
  const bottles = [
    { name: "山崎", val: 80, days: "あと4日", date: "08.03", color: "var(--error)" },
    { name: "チャミスル", val: 25, days: "あと121日", date: "09.28", color: "var(--gold)" },
    { name: "日本酒", val: 60, days: "あと46日", date: "07.15", color: "var(--gold)" },
  ];
  return (
    <div style={{ padding: "0 4px", width: "100%" }}>
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden" }}>
        {/* お客様ヘッダー */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", background: "rgba(245,166,35,0.04)", borderBottom: "1px solid var(--line)" }}>
          <span style={{ width: 22, height: 22, borderRadius: 99, background: "var(--gold)", color: "#1a1208", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>O</span>
          <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: "var(--cream)" }}>ota 様</span>
          <span style={{ fontSize: 9, color: "var(--gold)", background: "rgba(245,166,35,0.1)", border: "1px solid rgba(245,166,35,0.3)", borderRadius: 99, padding: "2px 8px", fontWeight: 600, animation: "tut-highlight 2s ease-in-out infinite" }}>計 3 本</span>
        </div>
        {/* ボトル行 */}
        {bottles.map((b, i) => (
          <div key={i} style={{ padding: "10px 12px", borderBottom: i < bottles.length - 1 ? "1px solid var(--line)" : "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 6, height: 6, borderRadius: 99, background: b.color }} />
              <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: "var(--cream)" }}>{b.name}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: b.color === "var(--error)" ? "var(--error)" : "var(--cream)" }}>{b.val}<span style={{ fontSize: 8, color: "var(--cream-dim)" }}>%</span></span>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 9, color: b.color === "var(--error)" ? "var(--error)" : "var(--cream-dim)", background: b.color === "var(--error)" ? "rgba(255,159,170,0.08)" : "var(--bg)", border: `1px solid ${b.color === "var(--error)" ? "rgba(255,159,170,0.3)" : "var(--line)"}`, borderRadius: 5, padding: "1px 5px" }}>{b.days}</div>
                <div style={{ fontSize: 7, color: "var(--muted)", marginTop: 2 }}>{b.date}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 残量モーダル風のビジュアル（ボトル + 数値 + カウントダウン）
export function RemainingModalVisual() {
  return (
    <div style={{ padding: "0 4px", display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
      {/* カウントダウン */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 10, padding: "8px 12px", display: "flex", justifyContent: "space-around", textAlign: "center" }}>
        {[["04","日"],["14","時"],["06","分"],["18","秒"]].map(([v,l],i) => (
          <div key={i}>
            <div className="serif" style={{ fontSize: 16, fontWeight: 700, color: "var(--cream)", lineHeight: 1 }}>{v}</div>
            <div style={{ fontSize: 8, color: "var(--cream-dim)", marginTop: 2 }}>{l}</div>
          </div>
        ))}
      </div>
      {/* ボトル + 数値 */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, padding: "4px 0" }}>
        <svg viewBox="0 0 60 140" width={36} height={84}>
          <defs>
            <clipPath id="tut-clip-rm">
              <path d="M22 0 h16 v18 c0 4 2 6 4 8 c6 6 10 12 10 22 v80 c0 6 -3 10 -10 10 H18 c-7 0 -10 -4 -10 -10 V48 c0 -10 4 -16 10 -22 c2 -2 4 -4 4 -8 z" />
            </clipPath>
            <linearGradient id="tut-liq-rm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F7B344" stopOpacity={0.9} />
              <stop offset="100%" stopColor="#8B4A12" />
            </linearGradient>
          </defs>
          <path d="M22 0 h16 v18 c0 4 2 6 4 8 c6 6 10 12 10 22 v80 c0 6 -3 10 -10 10 H18 c-7 0 -10 -4 -10 -10 V48 c0 -10 4 -16 10 -22 c2 -2 4 -4 4 -8 z"
            fill="rgba(240,234,224,0.06)" stroke="rgba(240,234,224,0.25)" strokeWidth={0.8} />
          <g clipPath="url(#tut-clip-rm)">
            <rect x={0} width={60} height={140} fill="url(#tut-liq-rm)" style={{ animation: "tut-bottle-rm 2.4s ease-in-out infinite" }} />
          </g>
        </svg>
        <div style={{ textAlign: "center" }}>
          <div className="serif" style={{ fontSize: 32, fontWeight: 700, color: "var(--cream)", lineHeight: 1, animation: "tut-num-rm 2.4s ease-in-out infinite" }}>
            <span>80</span>
            <span style={{ fontSize: 16, color: "var(--cream-dim)" }}>%</span>
          </div>
          <div style={{ fontSize: 10, color: "var(--cream-dim)", marginTop: 4 }}>3/4くらい</div>
        </div>
      </div>
      {/* クイック選択 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 4 }}>
        {[["100%","満タン"],["75%","3/4"],["50%","半分"]].map(([v,l],i) => (
          <div key={i} style={{ height: 26, borderRadius: 6, background: i === 1 ? "rgba(247,179,68,0.15)" : "var(--bg-elev)", border: `1px solid ${i === 1 ? "var(--gold)" : "var(--line)"}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0 }}>
            <span style={{ fontSize: 9, fontWeight: 700, color: i === 1 ? "var(--gold)" : "var(--cream)", lineHeight: 1 }}>{v}</span>
            <span style={{ fontSize: 7, color: i === 1 ? "var(--gold)" : "var(--muted)", marginTop: 1 }}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// 期限切れバナー + 廃棄ボタン
export function ExpiredBannerVisual() {
  return (
    <div style={{ padding: "0 4px", display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
      <div style={{ background: "rgba(255,159,170,0.08)", border: "1px solid rgba(255,159,170,0.3)", borderRadius: 12, padding: "10px 14px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--error)" }}>期限切れ 1本</div>
        <div style={{ fontSize: 11, color: "var(--cream-dim)", marginTop: 2 }}>廃棄が必要なボトルがあります</div>
      </div>
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: "10px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: "var(--error)" }} />
            <span className="serif" style={{ flex: 1, fontSize: 13, fontWeight: 700, color: "var(--cream)" }}>バランタイン</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}>60<span style={{ fontSize: 9, color: "var(--cream-dim)" }}>%</span></span>
            <div style={{ fontSize: 9, color: "var(--error)", background: "rgba(255,159,170,0.08)", border: "1px solid rgba(255,159,170,0.3)", borderRadius: 5, padding: "1px 5px" }}>期限切れ</div>
          </div>
          <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
            <div style={{ width: 36, height: 30, borderRadius: 8, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.25)", color: "var(--gold)", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>量</div>
            <div style={{ width: 36, height: 30, borderRadius: 8, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.25)", color: "var(--gold)", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>延</div>
            <div style={{ position: "relative", width: 36, height: 30, borderRadius: 8, background: "rgba(255,159,170,0.12)", border: "1px solid rgba(255,159,170,0.5)", color: "var(--error)", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", animation: "tut-highlight 2s ease-in-out infinite" }}>
              棄
              <div style={{ position: "absolute", width: 26, height: 26, borderRadius: 99, background: "rgba(255,255,255,0.25)", border: "2px solid rgba(255,255,255,0.6)", animation: "tut-tap 1.6s ease-in-out infinite" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SwipeVisual({ label }: { label: string }) {
  return (
    <div style={{ height: 80, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 13, color: "var(--cream-dim)", textAlign: "center", lineHeight: 1.8 }}>
        <div style={{ marginBottom: 8 }}>{label}</div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          {[0,1,2].map(i => <div key={i} style={{ width: 8, height: 8, borderRadius: 99, background: "var(--gold)", opacity: 0.3 + i * 0.3, animation: `tut-dot 1.2s ease-in-out ${i * 0.2}s infinite` }} />)}
        </div>
      </div>
    </div>
  );
}

// ── チュートリアルモーダル ─────────────────────────────────

export function TutorialModal({ steps, onClose }: { steps: TutorialStep[]; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const s = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 600, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div
        style={{ background: "var(--bg-elev)", borderRadius: "24px 24px 0 0", padding: "20px 24px 48px", width: "100%", maxWidth: 480 }}
        onClick={e => e.stopPropagation()}
      >
        {/* ハンドル */}
        <div style={{ width: 40, height: 4, background: "var(--line-2)", borderRadius: 99, margin: "0 auto 20px" }} />

        {/* ステップ数 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <span style={{ fontSize: 11, color: "var(--muted)", letterSpacing: "0.08em" }}>STEP {step + 1} / {steps.length}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer", lineHeight: 1 }}>✕</button>
        </div>

        {/* アニメーションエリア */}
        <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 16, marginBottom: 20, minHeight: 120, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {s.visual}
        </div>

        {/* テキスト */}
        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "var(--cream)" }}>{s.title}</h3>
        <p style={{ fontSize: 14, color: "var(--cream-dim)", lineHeight: 1.7, marginBottom: 24 }}>{s.desc}</p>

        {/* ドットインジケーター */}
        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 20 }}>
          {steps.map((_, i) => (
            <button key={i} onClick={() => setStep(i)} style={{ width: i === step ? 20 : 8, height: 8, borderRadius: 99, background: i === step ? "var(--gold)" : "var(--line-2)", border: "none", cursor: "pointer", transition: "all 0.2s ease", padding: 0 }} />
          ))}
        </div>

        {/* ナビゲーション */}
        <div style={{ display: "flex", gap: 10 }}>
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)} style={{ flex: 1, height: 52, borderRadius: 14, background: "transparent", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
              戻る
            </button>
          )}
          <button
            onClick={() => isLast ? onClose() : setStep(s => s + 1)}
            style={{ flex: 2, height: 52, borderRadius: 14, background: isLast ? "linear-gradient(180deg,#F7B344,#E0941A)" : "var(--bg-soft)", border: "none", color: isLast ? "#1a1208" : "var(--cream)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}
          >
            {isLast ? "わかった" : "次へ →"}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes tut-tap {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.5; }
          45% { transform: translate(-50%, -50%) scale(0.7); opacity: 1; }
          55% { transform: translate(-50%, -50%) scale(0.7); opacity: 1; }
        }
        @keyframes tut-slide-fill {
          0%, 15% { width: 48px; }
          65%, 80% { width: 100%; }
          95%, 100% { width: 48px; }
        }
        @keyframes tut-slide-handle {
          0%, 15% { left: 3px; }
          65%, 80% { left: calc(100% - 45px); }
          95%, 100% { left: 3px; }
        }
        @keyframes tut-highlight {
          0%, 100% { box-shadow: 0 0 0 0 rgba(245,166,35,0); }
          50% { box-shadow: 0 0 0 3px rgba(245,166,35,0.3); }
        }
        @keyframes tut-cursor {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes tut-dot {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-4px); opacity: 1; }
        }
        @keyframes tut-bar {
          0%, 20% { width: 40%; }
          70%, 85% { width: 75%; }
          100% { width: 40%; }
        }
        @keyframes tut-thumb {
          0%, 20% { left: calc(40% - 8px); }
          70%, 85% { left: calc(75% - 8px); }
          100% { left: calc(40% - 8px); }
        }
        @keyframes tut-count {
          0%, 20% { content: "40%"; opacity: 1; }
          70%, 85% { opacity: 1; }
          100% { opacity: 1; }
        }
        @keyframes tut-bottle-rm {
          0%, 15% { transform: translateY(50%); }
          50%, 70% { transform: translateY(20%); }
          100% { transform: translateY(50%); }
        }
        @keyframes tut-num-rm {
          0%, 15% { opacity: 0.5; }
          50%, 100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ── 使い方ボタン（各ページに配置） ───────────────────────

export function TutorialButton({ steps, label = "使い方" }: { steps: TutorialStep[]; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{ height: 32, padding: "0 14px", borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
      >
        {label}
      </button>
      {open && <TutorialModal steps={steps} onClose={() => setOpen(false)} />}
    </>
  );
}
