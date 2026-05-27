"use client";
import { useState } from "react";
import Link from "next/link";

const OPTIONS = [1, 2, 3, 6];

export default function SettingsPage() {
  const [selected, setSelected] = useState(3);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    localStorage.setItem("keepMonths", String(selected));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      {/* 保存完了トースト */}
      {saved && (
        <div style={{
          position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)",
          background: "var(--success)", color: "#0a1a0f",
          borderRadius: 99, padding: "10px 20px",
          fontWeight: 700, fontSize: 14, zIndex: 100,
          boxShadow: "0 4px 20px rgba(74,200,148,0.4)",
          whiteSpace: "nowrap",
        }}>
          ✓ 設定を保存しました
        </div>
      )}

      {/* ヘッダー */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <p className="eyebrow">STAFF · BAR LUMEN</p>
          <h1 className="serif" style={{ fontSize: 26, marginTop: 4 }}>設定</h1>
        </div>
        <Link href="/admin/dashboard" style={{
          width: 36, height: 36, borderRadius: 99,
          background: "var(--bg-elev)", border: "1px solid var(--line)",
          display: "flex", alignItems: "center", justifyContent: "center",
          textDecoration: "none", color: "var(--cream)", fontSize: 16,
        }}>←</Link>
      </div>

      {/* キープ期間設定 */}
      <div style={{
        background: "var(--bg-elev)",
        border: "1px solid var(--line)",
        borderRadius: 20, padding: 24, marginBottom: 24,
      }}>
        <div style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>来店時の更新期間</h2>
          <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6 }}>
            「また来てくださいましたか？」ボタンを押したときに、期限を何ヶ月延長するかを設定します。
          </p>
        </div>

        {/* 選択ボタン */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 20 }}>
          {OPTIONS.map(m => (
            <button
              key={m}
              onClick={() => setSelected(m)}
              style={{
                height: 72, borderRadius: 16,
                background: selected === m ? "rgba(245,166,35,0.15)" : "var(--bg)",
                border: `2px solid ${selected === m ? "var(--gold)" : "var(--line)"}`,
                color: selected === m ? "var(--gold)" : "var(--cream-dim)",
                cursor: "pointer", display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center", gap: 2,
              }}
            >
              <span style={{ fontSize: 22, fontWeight: 700, fontFamily: "var(--serif)" }}>{m}</span>
              <span style={{ fontSize: 11 }}>ヶ月</span>
            </button>
          ))}
        </div>

        {/* 現在の設定の説明 */}
        <div style={{
          background: "var(--bg)",
          border: "1px solid var(--line)",
          borderRadius: 14, padding: 16,
          display: "flex", alignItems: "center", gap: 12,
        }}>
          <span style={{ fontSize: 24 }}>📅</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>
              現在の設定：{selected}ヶ月
            </div>
            <div style={{ fontSize: 12, color: "var(--cream-dim)" }}>
              来店確認すると、本日から{selected}ヶ月後に期限が更新されます
            </div>
          </div>
        </div>
      </div>

      {/* 保存ボタン */}
      <button onClick={handleSave} style={{
        width: "100%", height: 52, borderRadius: 14,
        background: "linear-gradient(180deg,#F7B344,#E0941A)",
        color: "#1a1208", border: "none",
        fontSize: 15, fontWeight: 700, cursor: "pointer",
      }}>
        ✓ この設定で保存する
      </button>

      <div style={{ marginTop: 16, textAlign: "center" }}>
        <Link href="/admin/dashboard" style={{ color: "var(--muted)", fontSize: 13, textDecoration: "none" }}>
          ← ダッシュボードに戻る
        </Link>
      </div>
    </main>
  );
}