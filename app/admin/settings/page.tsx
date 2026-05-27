"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { addDrink, deleteDrink, listShopDrinks } from "@/lib/api";
import { getStaffToken, getStaffShop } from "@/lib/auth";
import type { Drink } from "@/lib/types";

const OPTIONS = [1, 2, 3, 6];

export default function SettingsPage() {
  const [selected, setSelected] = useState(3);
  const [saved, setSaved] = useState(false);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [newDrink, setNewDrink] = useState("");
  const [adding, setAdding] = useState(false);
  const [shopName, setShopName] = useState("BAR");

  useEffect(() => {
    const saved = localStorage.getItem("keepMonths");
    if (saved) setSelected(parseInt(saved));
    const shop = getStaffShop();
    if (shop) {
      setShopName(shop.name);
      listShopDrinks(shop.id).then(setDrinks).catch(() => {});
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem("keepMonths", String(selected));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAddDrink = async () => {
    const token = getStaffToken();
    if (!token || !newDrink.trim()) return;
    setAdding(true);
    try {
      const drink = await addDrink(token, newDrink.trim());
      setDrinks(prev => [...prev, drink].sort((a, b) => a.name.localeCompare(b.name)));
      setNewDrink("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "追加に失敗しました");
    }
    setAdding(false);
  };

  const handleDeleteDrink = async (id: number) => {
    const token = getStaffToken();
    if (!token) return;
    await deleteDrink(token, id).catch(() => {});
    setDrinks(prev => prev.filter(d => d.id !== id));
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      {saved && (
        <div style={{ position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)", background: "var(--success)", color: "#0a1a0f", borderRadius: 99, padding: "10px 20px", fontWeight: 700, fontSize: 14, zIndex: 100, boxShadow: "0 4px 20px rgba(74,200,148,0.4)", whiteSpace: "nowrap" }}>
          ✓ 設定を保存しました
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <p className="eyebrow">STAFF · {shopName}</p>
          <h1 className="serif" style={{ fontSize: 26, marginTop: 4 }}>設定</h1>
        </div>
        <Link href="/admin/dashboard" style={{ width: 36, height: 36, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "var(--cream)", fontSize: 16 }}>←</Link>
      </div>

      {/* キープ期間設定 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>来店時の更新期間</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          「また来てくださいましたか？」ボタンを押したときに期限を何ヶ月延長するか設定します。
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 20 }}>
          {OPTIONS.map(m => (
            <button key={m} onClick={() => setSelected(m)} style={{ height: 72, borderRadius: 16, background: selected === m ? "rgba(245,166,35,0.15)" : "var(--bg)", border: `2px solid ${selected === m ? "var(--gold)" : "var(--line)"}`, color: selected === m ? "var(--gold)" : "var(--cream-dim)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <span style={{ fontSize: 22, fontWeight: 700, fontFamily: "var(--serif)" }}>{m}</span>
              <span style={{ fontSize: 11 }}>ヶ月</span>
            </button>
          ))}
        </div>
        <button onClick={handleSave} style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
          ✓ 保存する
        </button>
      </div>

      {/* 取り扱い酒管理 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>取り扱い酒の管理</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          登録したお酒はお客さんがボトルキープ申請するときのドロップダウンに表示されます。
        </p>

        {/* 追加フォーム */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input
            value={newDrink}
            onChange={e => setNewDrink(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleAddDrink()}
            placeholder="例: Yamazaki 12年"
            style={{ flex: 1, height: 48, borderRadius: 12, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 14, padding: "0 14px", outline: "none" }}
          />
          <button
            onClick={handleAddDrink}
            disabled={!newDrink.trim() || adding}
            style={{ height: 48, padding: "0 20px", borderRadius: 12, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: !newDrink.trim() ? 0.5 : 1, whiteSpace: "nowrap" }}
          >
            {adding ? "追加中…" : "+ 追加"}
          </button>
        </div>

        {/* 酒一覧 */}
        {drinks.length === 0 ? (
          <div style={{ textAlign: "center", padding: "24px 0", color: "var(--muted)", fontSize: 13 }}>
            まだ登録されていません
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {drinks.map(d => (
              <div key={d.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 12, padding: "12px 16px" }}>
                <span style={{ fontSize: 14, fontWeight: 500 }}>🍾 {d.name}</span>
                <button
                  onClick={() => handleDeleteDrink(d.id)}
                  style={{ width: 32, height: 32, borderRadius: 99, background: "rgba(255,159,170,0.08)", border: "1px solid rgba(255,159,170,0.2)", color: "var(--error)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 24, textAlign: "center" }}>
        <Link href="/admin/dashboard" style={{ color: "var(--muted)", fontSize: 13, textDecoration: "none" }}>
          ← ダッシュボードに戻る
        </Link>
      </div>
    </main>
  );
}
