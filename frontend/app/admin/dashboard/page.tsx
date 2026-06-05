"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getShopBottles, registerBottle, updateBottle, deleteBottle,
  staffLogout, getPendingBottles, approveBottle, analyzeBottleImage, listShopDrinks,
} from "@/lib/api";
import { getStaffToken, getStaffShop, clearStaffSession } from "@/lib/auth";
import type { Bottle as ApiBottle, PendingBottleItem, Drink } from "@/lib/types";
import { TutorialButton, TapVisual, ListSelectVisual, FormVisual, BottleCardVisual, CustomerGroupVisual, RemainingModalVisual, ExpiredBannerVisual } from "@/components/Tutorial";

type BottleState = "ok" | "warn" | "expired";

type Bottle = {
  id: number;
  name: string;
  liquor: string;
  remaining: number;
  expires: string;
  expiresIso: string;
  state: BottleState;
};

function toUiBottle(b: ApiBottle): Bottle {
  const expiresAt = b.expires_at ? new Date(b.expires_at) : null;
  const now = new Date();
  const daysLeft = expiresAt ? Math.floor((expiresAt.getTime() - now.getTime()) / 86400000) : 0;
  const state: BottleState = !expiresAt || daysLeft < 0 ? "expired" : daysLeft <= 7 ? "warn" : "ok";
  const expires = expiresAt
    ? `${expiresAt.getFullYear()}.${String(expiresAt.getMonth() + 1).padStart(2, "0")}.${String(expiresAt.getDate()).padStart(2, "0")}`
    : "—";
  return {
    id: b.id,
    name: b.guest_name ? `${b.guest_name} 様` : "—",
    liquor: b.drink_name ?? "—",
    remaining: b.remaining_percent,
    expires,
    expiresIso: b.expires_at ?? "",
    state,
  };
}

function addMonthsDate(months: number): Date {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

function today(): string { return formatDate(new Date()); }

function getKeepMonths(): number {
  if (typeof window === "undefined") return 3;
  return parseInt(localStorage.getItem("keepMonths") ?? "3");
}

export default function DashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"bottles" | "pending">("pending");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [confirmMonths, setConfirmMonths] = useState(3);
  const [bottles, setBottles] = useState<Bottle[]>([]);
  const [pending, setPending] = useState<PendingBottleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [shopName, setShopName] = useState("BAR");
  const [approveForm, setApproveForm] = useState<{ id: number; drinkName: string; remaining: number; months: number } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [drinkSheet, setDrinkSheet] = useState<"approve" | "manual" | null>(null);
  const [drinkSearch, setDrinkSearch] = useState("");
  const [editingRemaining, setEditingRemaining] = useState<{ id: number; value: number; bottle: Bottle; customerName: string } | null>(null);
  const [savingRemaining, setSavingRemaining] = useState(false);
  const [showRemaining, setShowRemaining] = useState(true);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formLiquor, setFormLiquor] = useState("");
  const [formRemaining, setFormRemaining] = useState(100);
  const [formMonths, setFormMonths] = useState(3);
  const [submitting, setSubmitting] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const manualCameraInputRef = useRef<HTMLInputElement>(null);

  // 残量モーダル表示中だけ毎秒tick
  useEffect(() => {
    if (!editingRemaining) return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [editingRemaining]);

  const keepMonths = getKeepMonths();
  const newExpires = formatDate(addMonthsDate(keepMonths));

  useEffect(() => {
    const token = getStaffToken();
    const shop = getStaffShop();
    if (!token) { router.push("/admin"); return; }
    if (shop) setShopName(shop.name);
    const sr = localStorage.getItem("showRemaining");
    setShowRemaining(sr !== "false");
    setFormMonths(getKeepMonths());
    Promise.all([
      getShopBottles(token).then(data =>setBottles(data.map(toUiBottle))),
      getPendingBottles(token).then(data =>setPending(data)),
      shop ? listShopDrinks(shop.id).then(data =>setDrinks(data)).catch(() => {}) : Promise.resolve(),
    ])
      .catch(() => { clearStaffSession(); router.push("/admin"); })
      .finally(() =>setLoading(false));
  }, [router]);

  const refreshPending = async () => {
    const token = getStaffToken();
    if (!token) return;
    const data = await getPendingBottles(token).catch(() =>[] as PendingBottleItem[]);
    setPending(data);
  };

  const handleLogout = async () => {
    const token = getStaffToken();
    if (token) await staffLogout(token).catch(() => {});
    clearStaffSession();
    router.push("/admin");
  };

  const filteredBottles = bottles.filter(b => {
    const q = search.toLowerCase();
    return q === "" || b.name.toLowerCase().includes(q) || b.liquor.toLowerCase().includes(q);
  });

  // Group filtered bottles by customer name
  const groupedBottles = Object.entries(
    filteredBottles.reduce<Record<string, Bottle[]>>((acc, b) => {
      const key = b.name;
      if (!acc[key]) acc[key] = [];
      acc[key].push(b);
      return acc;
    }, {})
  ).sort(([a], [b]) => {
    if (a === "—") return 1;
    if (b === "—") return -1;
    return a.localeCompare(b, "ja");
  });

  const handleVisitExecute = async () => {
    if (confirmId === null) return;
    const token = getStaffToken();
    if (!token) return;
    const expiresAt = addMonthsDate(confirmMonths);
    try {
      const result = await updateBottle(token, confirmId, { expires_at: expiresAt.toISOString() });
      setBottles(prev =>prev.map(b =>b.id === confirmId ? toUiBottle(result) : b));
      setUpdated(bottles.find(b =>b.id === confirmId)?.name ?? "期限を更新しました");
      setTimeout(() =>setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setConfirmId(null);
  };

  const handleDeleteExecute = async () => {
    if (deleteId === null) return;
    const token = getStaffToken();
    if (token) await deleteBottle(token, deleteId).catch(() => {});
    setBottles(prev =>prev.filter(b =>b.id !== deleteId));
    setDeleteId(null);
  };

  const handleSaveRemaining = async () => {
    if (!editingRemaining) return;
    const token = getStaffToken();
    if (!token) return;
    setSavingRemaining(true);
    try {
      const result = await updateBottle(token, editingRemaining.id, { remaining_percent: editingRemaining.value });
      setBottles(prev =>prev.map(b =>b.id === editingRemaining.id ? toUiBottle(result) : b));
      setEditingRemaining(null);
      setUpdated("残量を更新しました");
      setTimeout(() =>setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setSavingRemaining(false);
  };

  const handleAnalyzeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !approveForm) return;
    const token = getStaffToken();
    if (!token) return;
    setAnalyzing(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await analyzeBottleImage(token, base64, file.type);
      setApproveForm(prev =>prev ? {
        ...prev,
        drinkName: res.name ?? prev.drinkName,
        remaining: res.remaining_percent ?? prev.remaining,
      } : prev);
    } catch (e) {
      alert(e instanceof Error ? e.message : "画像解析に失敗しました");
    }
    setAnalyzing(false);
    if (e.target) e.target.value = "";
  };

  const handleAnalyzeImageManual = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const token = getStaffToken();
    if (!token) return;
    setAnalyzing(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await analyzeBottleImage(token, base64, file.type);
      if (res.name) setFormLiquor(res.name);
      if (res.remaining_percent != null) setFormRemaining(res.remaining_percent);
    } catch (e) {
      alert(e instanceof Error ? e.message : "画像解析に失敗しました");
    }
    setAnalyzing(false);
    if (e.target) e.target.value = "";
  };

  const handleApproveSubmit = async () => {
    if (!approveForm) return;
    const token = getStaffToken();
    if (!token) return;
    try {
      const bottle = await approveBottle(token, approveForm.id, {
        drink_name: approveForm.drinkName,
        remaining_percent: approveForm.remaining,
        expires_days: approveForm.months * 30,
      });
      setBottles(prev =>[toUiBottle(bottle), ...prev]);
      setPending(prev =>prev.filter(p =>p.id !== approveForm.id));
      setApproveForm(null);
      setUpdated("申請を承認しました");
      setTimeout(() =>setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "承認に失敗しました");
    }
  };

  const handleReject = async (id: number) => {
    const token = getStaffToken();
    if (!token) return;
    try {
      await deleteBottle(token, id);
      setPending(prev =>prev.filter(p =>p.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "却下に失敗しました");
    }
  };

  const handleRegister = async () => {
    const token = getStaffToken();
    if (!token || !formName.trim() || !formLiquor.trim()) return;
    setSubmitting(true);
    try {
      const b = await registerBottle(token, {
        guest_name: formName.trim(),
        drink_name: formLiquor.trim(),
        expires_days: formMonths * 30,
        email: formEmail.trim() || undefined,
        remaining_percent: formRemaining,
      });
      setBottles(prev => [toUiBottle(b), ...prev]);
      setFormName("");
      setFormEmail("");
      setFormLiquor("");
      setFormRemaining(100);
      setFormMonths(keepMonths);
      setTab("bottles");
      setUpdated("登録しました");
      setTimeout(() =>setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "登録に失敗しました");
    }
    setSubmitting(false);
  };

  const deleteTarget = bottles.find(b =>b.id === deleteId);
  const confirmBottle = bottles.find(b =>b.id === confirmId);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>

      {/* 期限更新確認ダイアログ */}
      {confirmId !== null && confirmBottle && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 340 }}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}></div>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 4 }}>期限を更新しますか？</h2>
              <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>{confirmBottle.name}・{confirmBottle.liquor}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, marginBottom: 20 }}>
              <button onClick={() =>setConfirmMonths(m =>Math.max(1, m - 1))} style={{ width: 44, height: 44, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 22, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
              <span style={{ fontSize: 22, fontWeight: 700, minWidth: 80, textAlign: "center" }}>{confirmMonths}ヶ月</span>
              <button onClick={() =>setConfirmMonths(m =>Math.min(24, m + 1))} style={{ width: 44, height: 44, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 22, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>＋</button>
            </div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>変更前</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: "var(--cream-dim)", textDecoration: "line-through" }}>{confirmBottle.expires}</span>
              </div>
              <div style={{ textAlign: "center", fontSize: 18, color: "var(--gold)", marginBottom: 12 }}>↓</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>変更後</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: "var(--success)" }}>{formatDate(addMonthsDate(confirmMonths))}</span>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={handleVisitExecute} style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>この内容で更新する</button>
              <button onClick={() =>setConfirmId(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {/* 削除確認ダイアログ */}
      {deleteId !== null && deleteTarget && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 340 }}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>️</div>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 6 }}>ボトルを削除しますか？</h2>
              <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>この操作は元に戻せません</p>
            </div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{deleteTarget.name}</div>
              <div style={{ fontSize: 14, color: "var(--cream-dim)" }}>{deleteTarget.liquor}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={handleDeleteExecute} style={{ width: "100%", height: 52, borderRadius: 14, background: "rgba(255,159,170,0.1)", color: "var(--error)", border: "1px solid rgba(255,159,170,0.4)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>削除する</button>
              <button onClick={() =>setDeleteId(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {/* 残量更新モーダル */}
      {editingRemaining && (() => {
        const b = editingRemaining.bottle;
        const expiresMs = b.expiresIso ? new Date(b.expiresIso).getTime() : 0;
        const diff = Math.max(0, expiresMs - nowTick);
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        const isExpired = expiresMs > 0 && diff === 0;
        const value = editingRemaining.value;
        const liquidLabel = value >= 88 ? "満タン" : value >= 65 ? "3/4" : value >= 38 ? "半分" : value >= 18 ? "1/4" : value >= 5 ? "わずか" : "空";
        const quickValues: [number, string][] = [[100,"満タン"],[75,"3/4"],[50,"半分"],[25,"1/4"],[10,"わずか"],[0,"空"]];

        return (
          <div style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={() => setEditingRemaining(null)}>
            <div onClick={e => e.stopPropagation()} style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 24, width: "100%", maxWidth: 380, maxHeight: "90vh", overflowY: "auto" }}>
              {/* ヘッダー */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
                <div>
                  <p className="eyebrow" style={{ color: "var(--gold)", marginBottom: 2 }}>残量更新</p>
                  <h2 className="serif" style={{ fontSize: 22, marginBottom: 2 }}>{b.liquor}</h2>
                  <p style={{ fontSize: 12, color: "var(--cream-dim)" }}>{editingRemaining.customerName}</p>
                </div>
                <button onClick={() => setEditingRemaining(null)} style={{ width: 32, height: 32, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 14, cursor: "pointer" }}>✕</button>
              </div>

              {/* 期限カウントダウン */}
              <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 14, padding: "12px 16px", marginBottom: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 11, color: "var(--gold)", fontWeight: 700, letterSpacing: "0.08em" }}>キープ期限まで</span>
                  <span style={{ fontSize: 11, color: "var(--cream-dim)" }}>{b.expires}</span>
                </div>
                {isExpired ? (
                  <div style={{ textAlign: "center", fontSize: 20, fontWeight: 700, color: "var(--error)", padding: "8px 0" }}>期限切れ</div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center" }}>
                    {[[d,"日"],[h,"時"],[m,"分"],[s,"秒"]].map(([v, l], i) => (
                      <div key={i}>
                        <div className="serif" style={{ fontSize: 26, fontWeight: 700, color: "var(--cream)", lineHeight: 1 }}>{String(v).padStart(2,"0")}</div>
                        <div style={{ fontSize: 10, color: "var(--cream-dim)", marginTop: 4 }}>{l}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ボトル形ビジュアル + 残量数値 */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 24, marginBottom: 20 }}>
                <svg viewBox="0 0 60 140" width={64} height={150}>
                  <defs>
                    <clipPath id="remain-clip">
                      <path d="M22 0 h16 v18 c0 4 2 6 4 8 c6 6 10 12 10 22 v80 c0 6 -3 10 -10 10 H18 c-7 0 -10 -4 -10 -10 V48 c0 -10 4 -16 10 -22 c2 -2 4 -4 4 -8 z" />
                    </clipPath>
                  </defs>
                  <path
                    d="M22 0 h16 v18 c0 4 2 6 4 8 c6 6 10 12 10 22 v80 c0 6 -3 10 -10 10 H18 c-7 0 -10 -4 -10 -10 V48 c0 -10 4 -16 10 -22 c2 -2 4 -4 4 -8 z"
                    fill="rgba(240,234,224,0.06)"
                    stroke="rgba(240,234,224,0.25)"
                    strokeWidth={0.8}
                  />
                  <g clipPath="url(#remain-clip)">
                    <rect x={0} y={140 - (value / 100) * 110} width={60} height={140}
                      fill="url(#liquid-grad)" />
                  </g>
                  <defs>
                    <linearGradient id="liquid-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F7B344" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#8B4A12" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                </svg>
                <div style={{ textAlign: "center" }}>
                  <div className="serif" style={{ fontSize: 48, fontWeight: 700, color: "var(--cream)", lineHeight: 1 }}>
                    {value}<span style={{ fontSize: 22, color: "var(--cream-dim)" }}>%</span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--cream-dim)", marginTop: 6 }}>{liquidLabel}くらい</div>
                </div>
              </div>

              {/* スライダー */}
              <div style={{ marginBottom: 18 }}>
                <input
                  type="range" min={0} max={100} step={1}
                  value={value}
                  onChange={e => setEditingRemaining(prev => prev ? { ...prev, value: parseInt(e.target.value) } : prev)}
                  style={{ width: "100%", accentColor: "var(--gold)" }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 10, color: "var(--muted)" }}>
                  {[0,25,50,75,100].map(n => <span key={n}>{n}</span>)}
                </div>
              </div>

              {/* クイック選択 */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 18 }}>
                {quickValues.map(([v, l]) => (
                  <button
                    key={v}
                    onClick={() => setEditingRemaining(prev => prev ? { ...prev, value: v } : prev)}
                    style={{ height: 52, borderRadius: 12, background: value === v ? "rgba(247,179,68,0.15)" : "var(--bg)", border: `1px solid ${value === v ? "var(--gold)" : "var(--line)"}`, color: value === v ? "var(--gold)" : "var(--cream)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{v}%</span>
                    <span style={{ fontSize: 10, color: value === v ? "var(--gold)" : "var(--muted)", marginTop: 2 }}>{l}</span>
                  </button>
                ))}
              </div>

              {/* ボタン */}
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setEditingRemaining(null)} style={{ flex: 1, height: 52, borderRadius: 14, background: "transparent", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>キャンセル</button>
                <button onClick={handleSaveRemaining} disabled={savingRemaining} style={{ flex: 2, height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", border: "none", color: "#1a1208", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                  {savingRemaining ? "保存中…" : "残量を保存"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* お酒選択ボトムシート */}
      {drinkSheet && (
        <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)" }} onClick={() =>setDrinkSheet(null)} />
          <div style={{ position: "relative", background: "var(--bg-elev)", borderRadius: "24px 24px 0 0", padding: "20px 20px 40px", maxHeight: "70vh", display: "flex", flexDirection: "column" }}>
            <div style={{ width: 40, height: 4, background: "var(--line-2)", borderRadius: 99, margin: "0 auto 16px" }} />
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14, textAlign: "center" }}>お酒を選択</div>
            <input
              autoFocus
              value={drinkSearch}
              onChange={e =>setDrinkSearch(e.target.value)}
              placeholder="検索…"
              style={{ ...inputStyle, marginBottom: 12, flexShrink: 0 }}
            />
            <div style={{ overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
              {drinks
                .filter(d =>d.name.toLowerCase().includes(drinkSearch.toLowerCase()))
                .map(d => {
                  const currentName = drinkSheet === "approve" ? (approveForm?.drinkName ?? "") : formLiquor;
                  const isSelected = currentName === d.name;
                  return (
                    <button
                      key={d.id}
                      onClick={() => {
                        if (drinkSheet === "approve") {
                          setApproveForm(f =>f ? { ...f, drinkName: d.name } : f);
                        } else {
                          setFormLiquor(d.name);
                        }
                        setDrinkSheet(null);
                      }}
                      style={{ width: "100%", height: 52, borderRadius: 14, background: isSelected ? "rgba(247,179,68,0.15)" : "var(--bg)", border: isSelected ? "1px solid var(--gold)" : "1px solid var(--line)", color: "var(--cream)", fontSize: 15, fontWeight: isSelected ? 700 : 400, cursor: "pointer", textAlign: "left", padding: "0 16px" }}
                    >
                      {isSelected && <span style={{ color: "var(--gold)", marginRight: 8 }}></span>}
                      {d.name}
                    </button>
                  );
                })}
              {drinks.filter(d =>d.name.toLowerCase().includes(drinkSearch.toLowerCase())).length === 0 && (
                <div style={{ textAlign: "center", color: "var(--muted)", fontSize: 14, padding: "20px 0" }}>該当なし</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 承認フォームダイアログ */}
      {approveForm && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 360 }}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}></div>
              <h2 className="serif" style={{ fontSize: 20, marginBottom: 4 }}>申請を承認する</h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <label style={labelStyle}>酒名</label>
                  <button onClick={() =>cameraInputRef.current?.click()} disabled={analyzing} style={{ fontSize: 12, color: "var(--gold)", background: "none", border: "none", cursor: "pointer" }}>
                    {analyzing ? "解析中…" : "写真から読み取る"}
                  </button>
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    value={approveForm.drinkName}
                    onChange={e =>setApproveForm(f =>f ? { ...f, drinkName: e.target.value } : f)}
                    onFocus={() => { if (drinks.length >0) { setDrinkSearch(""); setDrinkSheet("approve"); } }}
                    placeholder="タップしてリストから選択…"
                    readOnly={drinks.length >0}
                    style={{ ...inputStyle, cursor: drinks.length >0 ? "pointer" : "text" }}
                  />
                  {approveForm.drinkName && (
                    <button onClick={() =>setApproveForm(f =>f ? { ...f, drinkName: "" } : f)} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--muted)", fontSize: 12, cursor: "pointer", lineHeight: 1 }}>クリア</button>
                  )}
                </div>
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleAnalyzeImage} />
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>残量</label>
                  <span style={{ fontSize: 20, fontWeight: 700 }}>{approveForm.remaining}%</span>
                </div>
                <input
                  type="range" min={0} max={100} step={5}
                  value={approveForm.remaining}
                  onChange={e => setApproveForm(f => f ? { ...f, remaining: parseInt(e.target.value) } : f)}
                  style={{ width: "100%", accentColor: "var(--gold)" }}
                />
              </div>
              <div>
                <label style={labelStyle}>キープ期限</label>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button onClick={() => setApproveForm(f => f ? { ...f, months: Math.max(1, f.months - 1) } : f)} style={{ width: 40, height: 40, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 20, cursor: "pointer" }}>−</button>
                  <span style={{ width: 72, textAlign: "center", fontSize: 18, fontWeight: 700 }}>{approveForm.months}ヶ月</span>
                  <button onClick={() => setApproveForm(f => f ? { ...f, months: Math.min(24, f.months + 1) } : f)} style={{ width: 40, height: 40, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 20, cursor: "pointer" }}>＋</button>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                <button
                  onClick={handleApproveSubmit}
                  disabled={!approveForm.drinkName.trim()}
                  style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", opacity: !approveForm.drinkName.trim() ? 0.5 : 1 }}
                >承認する</button>
                <button onClick={() =>setApproveForm(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>キャンセル</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 更新完了トースト */}
      {updated && (
        <div style={{ position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)", background: "var(--success)", color: "#0a1a0f", borderRadius: 99, padding: "10px 20px", fontWeight: 700, fontSize: 14, zIndex: 100, boxShadow: "0 4px 20px rgba(74,200,148,0.4)", whiteSpace: "nowrap" }}>
           {updated}
        </div>
      )}

      {/* ヘッダー */}
      <div style={{ padding: "60px 24px 20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <p className="eyebrow">STAFF · {shopName}</p>
          <h1 className="serif" style={{ fontSize: 26, marginTop: 4 }}>管理ダッシュボード</h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <TutorialButton steps={[
            {
              title: "申請を確認する",
              desc: "お客さんがアプリで申請すると「受付」タブに通知が届きます。赤いドットが目印です。",
              visual: <TapVisual label="受付  ●" color="blue" />,
            },
            {
              title: "申請を承認する",
              desc: "「承認する」ボタンを押すと酒名・残量・期限を設定する画面が開きます。写真からAIで自動読み取りもできます。",
              visual: <ListSelectVisual items={["山田 太郎様  ボトルキープ申請", "承認する", "却下"]} />,
            },
            {
              title: "アプリ未使用のお客様",
              desc: "アプリを使っていないお客様も手動で登録できます。メールアドレスを入れれば後でアプリと自動で紐づきます。",
              visual: <FormVisual fields={["お客様名 *", "メールアドレス", "酒名 *"]} />,
            },
            {
              title: "お客様ごとに管理",
              desc: "一覧タブではお客様ごとにボトルがまとまります。状態ドットの色（緑=OK、赤=要注意）で一目で確認できます。",
              visual: <CustomerGroupVisual />,
            },
            {
              title: "3つのボタンで操作",
              desc: "各ボトルの下にある「量・期・削」のボタンから操作します。量＝残量更新、期＝期限延長、削＝ボトル削除。",
              visual: <BottleCardVisual />,
            },
            {
              title: "残量を更新する",
              desc: "「残量」ボタンを押すとボトル形のビジュアル付きで更新画面が開きます。スライダーかクイック選択（満タン/3/4/半分など）で素早く保存できます。",
              visual: <RemainingModalVisual />,
            },
            {
              title: "期限切れの廃棄",
              desc: "期限切れのボトルは赤いバナーで通知。「廃棄」ボタンで削除を促します。スタッフ側からまとめて整理できます。",
              visual: <ExpiredBannerVisual />,
            },
          ]} />
          <Link href="/admin/settings" style={{ height: 36, padding: "0 14px", borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", textDecoration: "none", color: "var(--cream)", fontSize: 13, fontWeight: 600 }}>設定</Link>
        </div>
      </div>

      {/* タブ */}
      <div style={{ display: "flex", margin: "0 24px 24px", background: "var(--bg-elev)", borderRadius: 12, padding: 4, gap: 4 }}>
        {(["pending", "bottles"] as const).map(t =>(
          <button key={t} onClick={() => { setTab(t); if (t === "pending") refreshPending(); }} style={{ flex: 1, height: 40, borderRadius: 10, border: "none", background: tab === t ? "var(--bg-soft)" : "transparent", color: tab === t ? "var(--cream)" : "var(--muted)", fontWeight: 600, fontSize: 13, cursor: "pointer", position: "relative" }}>
            {t === "bottles" ? `一覧 ${bottles.length}` : (
              <>
                受付
                {pending.length >0 && (
                  <span style={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 99, background: "var(--error)" }} />
                )}
              </>
            )}
          </button>
        ))}
      </div>

      <div style={{ padding: "0 24px" }}>
        {tab === "pending" ? (
          <>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>読み込み中…</div>
            ) : (
              <>
                {/* 申請カード */}
                {pending.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 14 }}>
                    <div style={{ fontSize: 32, marginBottom: 12 }}></div>
                    新しい申請はありません
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {pending.map(p => {
                      const requestedAt = p.requested_at ? new Date(p.requested_at) : null;
                      const timeStr = requestedAt
                        ? `${String(requestedAt.getHours()).padStart(2, "0")}:${String(requestedAt.getMinutes()).padStart(2, "0")}`
                        : "—";
                      return (
                        <div key={p.id} style={{ background: "var(--bg-elev)", border: "1px solid rgba(126,184,247,0.3)", borderRadius: 16, padding: "16px 16px 12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{p.display_name ?? "—"}</div>
                              <div style={{ fontSize: 13, color: "var(--cream-dim)" }}>ボトルキープ申請</div>
                            </div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>{timeStr}</div>
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              onClick={() => setApproveForm({ id: p.id, drinkName: "", remaining: 80, months: keepMonths })}
                              style={{ flex: 1, height: 44, borderRadius: 12, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
                            >承認する</button>
                            <button onClick={() =>handleReject(p.id)} style={{ height: 44, padding: "0 14px", borderRadius: 12, background: "rgba(255,159,170,0.08)", color: "var(--error)", border: "1px solid rgba(255,159,170,0.3)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>却下</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 一括手動登録 */}
                <div style={{ margin: "28px 0 8px", display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
                  <span style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap" }}>アプリ未使用のお客様</span>
                  <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingBottom: 40 }}>
                  <div>
                    <label style={labelStyle}>お客様名 *</label>
                    <input value={formName} onChange={e =>setFormName(e.target.value)} placeholder="山田 太郎" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>メールアドレス</label>
                    <input value={formEmail} onChange={e =>setFormEmail(e.target.value)} placeholder="yamada@example.com" type="email" style={inputStyle} />
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>酒名 *</label>
                      <button onClick={() => manualCameraInputRef.current?.click()} disabled={analyzing} style={{ fontSize: 12, color: "var(--gold)", background: "none", border: "none", cursor: "pointer" }}>
                        {analyzing ? "解析中…" : "写真から読み取る"}
                      </button>
                    </div>
                    <div style={{ position: "relative" }}>
                      <input
                        value={formLiquor}
                        onFocus={() => { if (drinks.length > 0) { setDrinkSearch(""); setDrinkSheet("manual"); } }}
                        onChange={e => setFormLiquor(e.target.value)}
                        placeholder="タップしてリストから選択"
                        readOnly={drinks.length > 0}
                        style={{ ...inputStyle, cursor: drinks.length > 0 ? "pointer" : "text" }}
                      />
                      {formLiquor && (
                        <button onClick={() => setFormLiquor("")} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--muted)", fontSize: 12, cursor: "pointer" }}>クリア</button>
                      )}
                    </div>
                    <input ref={manualCameraInputRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleAnalyzeImageManual} />
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>残量</label>
                      <span style={{ fontSize: 16, fontWeight: 700 }}>{formRemaining}%</span>
                    </div>
                    <input
                      type="range" min={0} max={100} step={5}
                      value={formRemaining}
                      onChange={e => setFormRemaining(parseInt(e.target.value))}
                      style={{ width: "100%", accentColor: "var(--gold)" }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>キープ期限</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button onClick={() => setFormMonths(m => Math.max(1, m - 1))} style={{ width: 40, height: 40, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 20, cursor: "pointer" }}>−</button>
                      <span style={{ width: 72, textAlign: "center", fontSize: 18, fontWeight: 700 }}>{formMonths}ヶ月</span>
                      <button onClick={() => setFormMonths(m => Math.min(24, m + 1))} style={{ width: 40, height: 40, borderRadius: 99, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 20, cursor: "pointer" }}>＋</button>
                    </div>
                  </div>
                  <button
                    onClick={handleRegister}
                    disabled={submitting || !formName.trim() || !formLiquor.trim()}
                    style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", opacity: !formName.trim() || !formLiquor.trim() ? 0.5 : 1 }}
                  >
                    {submitting ? "登録中…" : "登録する"}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>読み込み中…</div>
            ) : (
              <>
                <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                  <input placeholder="お客様名・酒名で検索…" style={{ ...inputStyle, flex: 1 }} value={search} onChange={e =>setSearch(e.target.value)} />
                  {search && (
                    <button onClick={() =>setSearch("")} style={{ height: 52, padding: "0 16px", borderRadius: 14, background: "var(--bg-elev)", border: "1px solid var(--line)", color: "var(--muted)", fontSize: 13, cursor: "pointer" }}>クリア</button>
                  )}
                </div>

                {filteredBottles.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 14 }}>
                    {search ? `「${search}」に一致するボトルが見つかりません` : "ボトルがまだ登録されていません"}
                  </div>
                ) : (
                  <>
                  {/* 期限切れバナー */}
                  {!search && filteredBottles.filter(b => b.state === "expired").length > 0 && (
                    <div style={{ background: "rgba(255,159,170,0.08)", border: "1px solid rgba(255,159,170,0.3)", borderRadius: 14, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--error)" }}>期限切れ {filteredBottles.filter(b => b.state === "expired").length}本</div>
                        <div style={{ fontSize: 12, color: "var(--cream-dim)", marginTop: 2 }}>廃棄が必要なボトルがあります</div>
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {groupedBottles.map(([customerName, customerBottles]) => {
                      const initial = customerName === "—" ? "?" : customerName.replace(/[\s様]/g, "").charAt(0);
                      return (
                      <div key={customerName} style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 18, overflow: "hidden" }}>
                        {/* 顧客ヘッダー */}
                        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", background: "rgba(245,166,35,0.04)", borderBottom: "1px solid var(--line)" }}>
                          <span style={{ width: 28, height: 28, borderRadius: 99, background: "var(--gold)", color: "#1a1208", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, flexShrink: 0 }}>
                            {initial}
                          </span>
                          <span style={{ flex: 1, fontSize: 15, fontWeight: 700, color: "var(--cream)" }}>{customerName}</span>
                          <span style={{ fontSize: 11, color: "var(--gold)", background: "rgba(245,166,35,0.1)", border: "1px solid rgba(245,166,35,0.3)", borderRadius: 99, padding: "3px 10px", fontWeight: 600 }}>
                            計 {customerBottles.length} 本
                          </span>
                        </div>

                        {/* そのお客様のボトルリスト */}
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          {customerBottles.map((b, idx) => {
                            const dateLabel = b.state === "expired"
                              ? "期限切れ"
                              : `あと ${Math.max(0, Math.floor((new Date(b.expiresIso).getTime() - Date.now()) / 86400000))} 日`;
                            const dateSub = b.expires.slice(0,4) !== String(new Date().getFullYear()) ? b.expires : b.expires.slice(5);
                            const stateColor = b.state === "expired" ? "var(--error)" : b.state === "warn" ? "var(--error)" : "var(--gold)";
                            const isLast = idx === customerBottles.length - 1;
                            return (
                              <div key={b.id} style={{ padding: "16px 18px", borderBottom: isLast ? "none" : "1px solid var(--line)" }}>
                                {/* 上段: ドット + 酒名 + 残量 + 期限 */}
                                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                                  <span style={{ width: 7, height: 7, borderRadius: 99, background: stateColor, flexShrink: 0 }} />
                                  <div className="serif" style={{ flex: 1, fontWeight: 700, fontSize: 16, color: "var(--cream)" }}>{b.liquor}</div>
                                  {showRemaining && (
                                    <span style={{ fontSize: 17, fontWeight: 700, color: b.state === "expired" ? "var(--muted)" : b.state === "warn" ? "var(--error)" : "var(--cream)" }}>
                                      {b.remaining}<span style={{ fontSize: 10, color: "var(--cream-dim)", marginLeft: 1 }}>%</span>
                                    </span>
                                  )}
                                  <div style={{ textAlign: "right" }}>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: b.state === "expired" ? "var(--error)" : b.state === "warn" ? "var(--error)" : "var(--cream-dim)", background: b.state === "expired" ? "rgba(255,159,170,0.08)" : "var(--bg)", border: `1px solid ${b.state === "expired" || b.state === "warn" ? "rgba(255,159,170,0.3)" : "var(--line)"}`, borderRadius: 6, padding: "2px 7px", whiteSpace: "nowrap" }}>
                                      {dateLabel}
                                    </div>
                                    <div style={{ fontSize: 9, color: "var(--muted)", marginTop: 3 }}>{dateSub}</div>
                                  </div>
                                </div>

                                {/* 下段: アイコン風の小さい3ボタン */}
                                <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                                  <button
                                    onClick={() => setEditingRemaining({ id: b.id, value: b.remaining, bottle: b, customerName })}
                                    title="残量"
                                    style={{ width: 36, height: 30, borderRadius: 8, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.25)", color: "var(--gold)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                  >量</button>
                                  <button
                                    onClick={() => { setConfirmId(b.id); setConfirmMonths(keepMonths); }}
                                    title={b.state === "expired" ? "延長" : "期限"}
                                    style={{ width: 36, height: 30, borderRadius: 8, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.25)", color: "var(--gold)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                  >{b.state === "expired" ? "延" : "期"}</button>
                                  <button
                                    onClick={() => setDeleteId(b.id)}
                                    title={b.state === "expired" ? "廃棄" : "削除"}
                                    style={{ width: 36, height: 30, borderRadius: 8, background: "rgba(255,159,170,0.06)", border: "1px solid rgba(255,159,170,0.25)", color: "var(--error)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                  >{b.state === "expired" ? "棄" : "削"}</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 12, color: "var(--cream-dim)", display: "block", marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "var(--bg)", border: "1px solid var(--line)",
  color: "var(--cream)", fontSize: 15, padding: "0 16px", outline: "none",
  boxSizing: "border-box",
};
