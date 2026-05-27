"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getShopBottles, registerBottle, updateBottle, deleteBottle,
  staffLogout, getPendingBottles, approveBottle, analyzeBottleImage,
} from "@/lib/api";
import { getStaffToken, getStaffShop, clearStaffSession } from "@/lib/auth";
import type { Bottle as ApiBottle, PendingBottleItem } from "@/lib/types";
import { useRef } from "react";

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
  return { id: b.id, name: b.guest_name ? `${b.guest_name} 様` : "—", liquor: b.drink_name ?? "—", remaining: b.remaining_percent, expires, expiresIso: b.expires_at ?? "", state };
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
  const [tab, setTab] = useState<"register" | "bottles" | "pending">("register");
  const [bottles, setBottles] = useState<Bottle[]>([]);
  const [pending, setPending] = useState<PendingBottleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showComplete, setShowComplete] = useState(false);
  const [formName, setFormName] = useState("");
  const [formLiquor, setFormLiquor] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [shopName, setShopName] = useState("BAR");
  const [approveForm, setApproveForm] = useState<{ id: number; drinkName: string; remaining: number } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const keepMonths = getKeepMonths();
  const newExpires = formatDate(addMonthsDate(keepMonths));

  useEffect(() => {
    const token = getStaffToken();
    const shop = getStaffShop();
    if (!token) { router.push("/admin"); return; }
    if (shop) setShopName(shop.name);
    Promise.all([
      getShopBottles(token).then(data => setBottles(data.map(toUiBottle))),
      getPendingBottles(token).then(data => setPending(data)),
    ])
      .catch(() => { clearStaffSession(); router.push("/admin"); })
      .finally(() => setLoading(false));
  }, [router]);

  const refreshPending = async () => {
    const token = getStaffToken();
    if (!token) return;
    const data = await getPendingBottles(token).catch(() => [] as PendingBottleItem[]);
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

  const handleVisitExecute = async () => {
    if (confirmId === null) return;
    const token = getStaffToken();
    if (!token) return;
    const expiresAt = addMonthsDate(keepMonths);
    try {
      const result = await updateBottle(token, confirmId, { expires_at: expiresAt.toISOString() });
      setBottles(prev => prev.map(b => b.id === confirmId ? toUiBottle(result) : b));
      const name = bottles.find(b => b.id === confirmId)?.name ?? "";
      setUpdated(name);
      setTimeout(() => setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setConfirmId(null);
  };

  const handleDeleteExecute = async () => {
    if (deleteId === null) return;
    const token = getStaffToken();
    if (token) await deleteBottle(token, deleteId).catch(() => {});
    setBottles(prev => prev.filter(b => b.id !== deleteId));
    setDeleteId(null);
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
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await analyzeBottleImage(token, base64, file.type);
      setApproveForm(prev => prev ? {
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

  const handleApproveSubmit = async () => {
    if (!approveForm) return;
    const token = getStaffToken();
    if (!token) return;
    try {
      const bottle = await approveBottle(token, approveForm.id, {
        drink_name: approveForm.drinkName,
        remaining_percent: approveForm.remaining,
        expires_days: keepMonths * 30,
      });
      setBottles(prev => [toUiBottle(bottle), ...prev]);
      setPending(prev => prev.filter(p => p.id !== approveForm.id));
      setApproveForm(null);
      setUpdated("申請を承認しました");
      setTimeout(() => setUpdated(null), 2500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "承認に失敗しました");
    }
  };

  const handleReject = async (id: number) => {
    const token = getStaffToken();
    if (!token) return;
    try {
      await deleteBottle(token, id);
      setPending(prev => prev.filter(p => p.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "却下に失敗しました");
    }
  };

  const handleRegisterConfirm = async () => {
    const token = getStaffToken();
    if (!token) return;
    setSubmitting(true);
    try {
      const bottle = await registerBottle(token, {
        guest_name: formName,
        drink_name: formLiquor,
        expires_days: keepMonths * 30,
      });
      setBottles(prev => [toUiBottle(bottle), ...prev]);
      setShowComplete(false);
      setFormName("");
      setFormLiquor("");
      setTab("bottles");
    } catch (e) {
      alert(e instanceof Error ? e.message : "登録に失敗しました");
    }
    setSubmitting(false);
  };

  const confirmBottle = bottles.find(b => b.id === confirmId);
  const deleteTarget  = bottles.find(b => b.id === deleteId);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>

      {/* 来店確認ダイアログ */}
      {confirmId !== null && confirmBottle && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 340 }}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🍶</div>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 6 }}>期限を更新しますか？</h2>
              <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>{confirmBottle.name}・{confirmBottle.liquor}</p>
            </div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>変更前</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: "var(--cream-dim)", textDecoration: "line-through" }}>{confirmBottle.expires}</span>
              </div>
              <div style={{ textAlign: "center", fontSize: 20, color: "var(--gold)", marginBottom: 12 }}>↓</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>変更後</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: "var(--success)" }}>{newExpires}</span>
              </div>
            </div>
            <div style={{ textAlign: "center", fontSize: 12, color: "var(--muted)", marginBottom: 20 }}>
              現在の設定：本日から {keepMonths} ヶ月更新
              <Link href="/admin/settings" style={{ color: "var(--gold)", marginLeft: 8, textDecoration: "none", fontSize: 12 }}>変更 →</Link>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={handleVisitExecute} style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                ✓ この内容で更新する
              </button>
              <button onClick={() => setConfirmId(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 削除確認ダイアログ */}
      {deleteId !== null && deleteTarget && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 340 }}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🗑️</div>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 6 }}>ボトルを削除しますか？</h2>
              <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>この操作は元に戻せません</p>
            </div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{deleteTarget.name}</div>
              <div style={{ fontSize: 14, color: "var(--cream-dim)", marginBottom: 4 }}>{deleteTarget.liquor}</div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>残量 {deleteTarget.remaining}% · 期限 {deleteTarget.expires}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={handleDeleteExecute} style={{ width: "100%", height: 52, borderRadius: 14, background: "rgba(255,159,170,0.1)", color: "var(--error)", border: "1px solid rgba(255,159,170,0.4)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                🗑️ 削除する
              </button>
              <button onClick={() => setDeleteId(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 登録完了ダイアログ */}
      {showComplete && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 340 }}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>✅</div>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 6 }}>登録内容の確認</h2>
              <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>以下の内容で登録しますか？</p>
            </div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 24, display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { label: "お客様名", value: formName },
                { label: "酒名",     value: formLiquor },
                { label: "残量",     value: "100%（新規）" },
                { label: "キープ日", value: today() },
                { label: "期限",     value: newExpires },
              ].map(r => (
                <div key={r.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{r.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{r.value}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={handleRegisterConfirm} disabled={submitting} style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "登録中…" : "✓ この内容で登録する"}
              </button>
              <button onClick={() => setShowComplete(false)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
                戻って修正する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 承認フォームダイアログ */}
      {approveForm && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line-2)", borderRadius: 24, padding: 28, width: "100%", maxWidth: 360 }}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🍾</div>
              <h2 className="serif" style={{ fontSize: 20, marginBottom: 4 }}>申請を承認する</h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <label style={labelStyle}>酒名</label>
                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={analyzing}
                    style={{ fontSize: 12, color: "var(--gold)", background: "none", border: "none", cursor: "pointer" }}
                  >
                    {analyzing ? "解析中…" : "📷 写真から読み取る"}
                  </button>
                </div>
                <input
                  value={approveForm.drinkName}
                  onChange={e => setApproveForm(f => f ? { ...f, drinkName: e.target.value } : f)}
                  placeholder="例: Yamazaki 12年"
                  style={inputStyle}
                />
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
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                <button
                  onClick={handleApproveSubmit}
                  disabled={!approveForm.drinkName.trim()}
                  style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", opacity: !approveForm.drinkName.trim() ? 0.5 : 1 }}
                >
                  ✓ 承認する
                </button>
                <button onClick={() => setApproveForm(null)} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
                  キャンセル
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 更新完了トースト */}
      {updated && (
        <div style={{ position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)", background: "var(--success)", color: "#0a1a0f", borderRadius: 99, padding: "10px 20px", fontWeight: 700, fontSize: 14, zIndex: 100, boxShadow: "0 4px 20px rgba(74,200,148,0.4)", whiteSpace: "nowrap" }}>
          ✓ {updated}
        </div>
      )}

      {/* ヘッダー */}
      <div style={{ padding: "60px 24px 20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <p className="eyebrow">STAFF · {shopName}</p>
          <h1 className="serif" style={{ fontSize: 26, marginTop: 4 }}>管理ダッシュボード</h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/settings" style={{ width: 36, height: 36, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", fontSize: 16 }}>⚙️</Link>
          <button onClick={handleLogout} style={{ width: 36, height: 36, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--cream)", fontSize: 16 }}>←</button>
        </div>
      </div>

      {/* タブ */}
      <div style={{ display: "flex", margin: "0 24px 24px", background: "var(--bg-elev)", borderRadius: 12, padding: 4, gap: 4 }}>
        {(["register", "bottles", "pending"] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); if (t === "pending") refreshPending(); }} style={{ flex: 1, height: 40, borderRadius: 10, border: "none", background: tab === t ? "var(--bg-soft)" : "transparent", color: tab === t ? "var(--cream)" : "var(--muted)", fontWeight: 600, fontSize: 13, cursor: "pointer", position: "relative" }}>
            {t === "register" ? "新規登録" : t === "bottles" ? `一覧 ${bottles.length}` : (
              <>
                申請
                {pending.length > 0 && (
                  <span style={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 99, background: "var(--error)" }} />
                )}
              </>
            )}
          </button>
        ))}
      </div>

      <div style={{ padding: "0 24px" }}>
        {tab === "register" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={labelStyle}>お客様名 *</label>
              <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="例: 山田 太郎" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>酒名 *</label>
              <input value={formLiquor} onChange={e => setFormLiquor(e.target.value)} placeholder="例: Yamazaki 12年" style={inputStyle} />
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>キープ日</label>
                <input value={today()} readOnly style={{ ...inputStyle, color: "var(--muted)" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>期限（自動）</label>
                <input value={newExpires} readOnly style={{ ...inputStyle, color: "var(--muted)" }} />
              </div>
            </div>
            <button
              onClick={() => setShowComplete(true)}
              disabled={!formName || !formLiquor}
              style={{ ...btnPrimaryStyle, opacity: (!formName || !formLiquor) ? 0.5 : 1, cursor: (!formName || !formLiquor) ? "not-allowed" : "pointer" }}
            >
              登録内容を確認する →
            </button>
          </div>
        ) : tab === "pending" ? (
          <>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>読み込み中…</div>
            ) : pending.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted)", fontSize: 14 }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>📭</div>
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
                          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{p.drink_name ?? "不明"}</div>
                          <div style={{ fontSize: 13, color: "var(--cream-dim)" }}>
                            {p.display_name ?? "匿名のお客様"} · 残量 {p.remaining_percent}%
                          </div>
                        </div>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>{timeStr}</div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => setApproveForm({ id: p.id, drinkName: "", remaining: 80 })}
                          style={{ flex: 1, height: 44, borderRadius: 12, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
                        >
                          ✓ 承認する
                        </button>
                        <button onClick={() => handleReject(p.id)} style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(255,159,170,0.08)", color: "var(--error)", border: "1px solid rgba(255,159,170,0.3)", fontSize: 18, cursor: "pointer" }}>
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>読み込み中…</div>
            ) : (
              <>
                <div style={{ background: "rgba(245,166,35,0.06)", border: "1px solid rgba(245,166,35,0.2)", borderRadius: 14, padding: "12px 16px", marginBottom: 16, display: "flex", gap: 12, alignItems: "center" }}>
                  <span style={{ fontSize: 24 }}>🍶</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>また来てくださいましたか？</div>
                    <div style={{ fontSize: 12, color: "var(--cream-dim)", lineHeight: 1.5, marginBottom: 6 }}>
                      来店確認ボタンを押すと期限が本日から {keepMonths} ヶ月更新されます
                    </div>
                    <Link href="/admin/settings" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--gold)", fontWeight: 600, textDecoration: "none", border: "1px solid rgba(245,166,35,0.4)", borderRadius: 8, padding: "4px 10px", background: "rgba(245,166,35,0.08)" }}>
                      キープ期限を変更しますか？ →
                    </Link>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                  <input placeholder="お客様名・酒名で検索…" style={{ ...inputStyle, flex: 1 }} value={search} onChange={e => setSearch(e.target.value)} />
                  {search && (
                    <button onClick={() => setSearch("")} style={{ width: 52, height: 52, borderRadius: 14, background: "var(--bg-elev)", border: "1px solid var(--line)", color: "var(--muted)", fontSize: 18, cursor: "pointer" }}>✕</button>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {filteredBottles.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 14 }}>
                      {search ? `「${search}」に一致するボトルが見つかりません` : "ボトルがまだ登録されていません"}
                    </div>
                  ) : filteredBottles.map(b => (
                    <div key={b.id} style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 14, padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{b.name}</div>
                          <div style={{ fontSize: 12, color: "var(--cream-dim)" }}>{b.liquor}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 20, fontWeight: 700, color: b.state === "expired" ? "var(--muted)" : b.state === "warn" ? "var(--error)" : "var(--cream)" }}>
                            {b.remaining}%
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: b.state === "expired" ? "var(--error)" : "var(--muted)", marginTop: 2 }}>
                            {b.state === "expired" ? "期限切れ" : `〜${b.expires.slice(5)}`}
                          </div>
                        </div>
                        <button onClick={() => setDeleteId(b.id)} style={{ width: 36, height: 36, borderRadius: 99, background: "rgba(255,159,170,0.06)", border: "1px solid rgba(255,159,170,0.2)", color: "var(--error)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          🗑️
                        </button>
                      </div>
                      <button onClick={() => setConfirmId(b.id)} style={{ width: "100%", height: 44, borderRadius: 10, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", color: "var(--gold)", fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                        🍶 また来てくださいましたか？ → 期限を更新する
                      </button>
                    </div>
                  ))}
                </div>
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
};

const btnPrimaryStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "linear-gradient(180deg,#F7B344,#E0941A)",
  color: "#1a1208", border: "none",
  fontSize: 15, fontWeight: 600,
};
