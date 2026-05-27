"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { staffLogin } from "@/lib/api";
import { saveStaffSession } from "@/lib/auth";

const SHOP_ID = Number(process.env.NEXT_PUBLIC_SHOP_ID ?? "1");

export default function AdminPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);

  const press = async (k: string) => {
    if (loading) return;
    if (k === "←") { setPin(p => p.slice(0, -1)); return; }
    if (pin.length >= 4) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 4) {
      setLoading(true);
      try {
        const res = await staffLogin(SHOP_ID, next);
        saveStaffSession(res.token, res.shop);
        router.push("/admin/dashboard");
      } catch {
        setShake(true);
        setTimeout(() => { setShake(false); setPin(""); setLoading(false); }, 600);
      }
    }
  };

  const keys = ["1","2","3","4","5","6","7","8","9","","0","←"];

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      {/* ヘッダー */}
      <div style={{ marginBottom: 40 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          background: "rgba(245,166,35,0.1)", border: "1px solid rgba(245,166,35,0.3)",
          borderRadius: 99, padding: "4px 12px", marginBottom: 16,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: "var(--gold)", display: "block" }} />
          <span style={{ fontSize: 11, color: "var(--gold)", fontWeight: 600, letterSpacing: "0.1em" }}>STAFF MODE</span>
        </div>
        <h1 className="serif" style={{ fontSize: 30, marginBottom: 6 }}>スタッフログイン</h1>
        <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>4桁のPINを入力</p>
      </div>

      {/* PINドット */}
      <div style={{
        display: "flex", justifyContent: "center", gap: 16,
        marginBottom: 48,
        animation: shake ? "shake 0.6s ease" : "none",
      }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{
            width: 16, height: 16, borderRadius: 99,
            background: i < pin.length ? "var(--gold)" : "transparent",
            border: `2px solid ${i < pin.length ? "var(--gold)" : "var(--line-2)"}`,
            transition: "all 0.15s ease",
          }} />
        ))}
      </div>

      {/* キーパッド */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(3, 1fr)",
        gap: 12, maxWidth: 280, margin: "0 auto 32px",
        opacity: loading ? 0.5 : 1,
      }}>
        {keys.map((k, i) => (
          k === "" ? (
            <div key={i} />
          ) : (
            <button
              key={i}
              onClick={() => press(k)}
              disabled={loading}
              style={{
                height: 72, borderRadius: 16,
                background: k === "←" ? "transparent" : "var(--bg-elev)",
                border: `1px solid ${k === "←" ? "transparent" : "var(--line)"}`,
                color: "var(--cream)",
                fontSize: k === "←" ? 20 : 24,
                fontWeight: 400,
                cursor: loading ? "not-allowed" : "pointer",
                fontFamily: "var(--serif)",
              }}
            >
              {k}
            </button>
          )
        ))}
      </div>

      <div style={{ marginTop: 32, textAlign: "center" }}>
        <Link href="/" style={{ color: "var(--gold)", fontSize: 14, textDecoration: "none" }}>← ホームに戻る</Link>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-10px); }
          40% { transform: translateX(10px); }
          60% { transform: translateX(-10px); }
          80% { transform: translateX(10px); }
        }
      `}</style>
    </main>
  );
}
