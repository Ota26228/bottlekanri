"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import BottleCard from "@/components/BottleCard";
import { TutorialButton, TapVisual, SlideVisual, ListSelectVisual } from "@/components/Tutorial";
import KepingLogo from "@/components/KepingLogo";
import Link from "next/link";
import { getMyBottles, updateProfile, customerLogout, passkeyRegStart, passkeyRegFinish, getPasskeyStatus, requestBottleKeep, listShops, listNearbyShops } from "@/lib/api";
import type { NearbyShop } from "@/lib/api";
import { getCustomerToken, getCustomerData, saveCustomerSession, clearCustomerSession } from "@/lib/auth";
import type { MyBottleItem } from "@/lib/api";
import type { Shop } from "@/lib/types";

type UiBottle = {
  id: string;
  liquor: string;
  customer: string;
  shop: string;
  remaining: number;
  kept: string;
  expires: string;
  daysLeft: number;
  status: string;
  accent: "whisky" | "gin" | "tequila" | "cognac" | "vodka" | "rum";
  expiresIso: string | null;
  keptAtIso: string | null;
  lastExtendedIso: string | null;
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

function toUiBottle(b: MyBottleItem): UiBottle {
  const expiresAt = b.expires_at ? new Date(b.expires_at) : null;
  const daysLeft  = expiresAt ? Math.floor((expiresAt.getTime() - Date.now()) / 86400000) : 0;
  return {
    id:        String(b.id),
    liquor:    b.drink_name ?? "申請中",
    customer:  "—",
    shop:      b.shop_name,
    remaining: b.remaining_percent,
    kept:      formatDate(b.kept_at),
    expires:   formatDate(b.expires_at),
    daysLeft,
    status:    b.status,
    accent:    "whisky",
    expiresIso:      b.expires_at,
    keptAtIso:       b.kept_at,
    lastExtendedIso: b.last_extended_at,
  };
}

type Sheet = "profile" | "request" | null;

export default function Home() {
  const router = useRouter();
  const [sheet, setSheet]         = useState<Sheet>(null);
  const [bottles, setBottles]     = useState<UiBottle[]>([]);
  const [nickname, setNickname]   = useState("ゲスト");
  const [email, setEmail]         = useState("");
  const [editNick, setEditNick]   = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [saved, setSaved]               = useState(false);
  const [avatarUrl, setAvatarUrl]       = useState<string | null>(null);
  const [passkeyDone, setPasskeyDone]         = useState(false);
  const [passkeyLoading, setPasskeyLoading]   = useState(false);
  const [passkeyRegistered, setPasskeyRegistered] = useState(false);
  const [requestShopId, setRequestShopId]     = useState<number | null>(null);
  const [requesting, setRequesting]           = useState(false);
  const [requestDone, setRequestDone]         = useState(false);
  const [shops, setShops]                     = useState<Shop[]>([]);
  const [nearbyShops, setNearbyShops]         = useState<NearbyShop[]>([]);
  const [nearbySheet, setNearbySheet]         = useState(false);
  const [locating, setLocating]               = useState(false);
  const [slidePos, setSlidePos]   = useState(0);
  const [sliding, setSliding]     = useState(false);
  const [slideDone, setSlideDone] = useState(false);
  const slideTrackRef = useRef<HTMLDivElement>(null);
  const slideStartX   = useRef(0);
  const fileInputRef  = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token    = getCustomerToken();
    const customer = getCustomerData();
    if (!token) { router.push("/auth"); return; }

    const customerName = customer
      ? (customer.display_name ?? customer.email ?? "ゲスト")
      : "ゲスト";

    if (customer) {
      setNickname(customerName);
      setEmail(customer.email ?? "");
      try {
        const savedAvatar = localStorage.getItem(`avatar_${customer.id}`);
        if (savedAvatar) setAvatarUrl(savedAvatar);
      } catch {}
    }

    getMyBottles(token)
      .then(data => setBottles(data.map(b => ({ ...toUiBottle(b), customer: customerName }))))
      .catch(() => { clearCustomerSession(); router.push("/auth"); });

    getPasskeyStatus(token)
      .then(data => setPasskeyRegistered(data.registered))
      .catch(() => {});

    listShops().then(setShops).catch(() => {});
  }, [router]);

  const openSheet = (s: Sheet) => {
    if (s === "profile") { setEditNick(nickname); setEditEmail(email); }
    setSheet(s);
    if (s === "request") { setSlidePos(0); setSliding(false); setSlideDone(false); }
  };

  const closeSheet = () => {
    setSheet(null);
    setSlidePos(0);
    setSliding(false);
    setSlideDone(false);
  };

  const handleSaveProfile = async () => {
    const token = getCustomerToken();
    if (!token) return;
    try {
      const updated = await updateProfile(token, {
        display_name: editNick || undefined,
        email:        editEmail || undefined,
      });
      setNickname(updated.display_name ?? updated.email ?? "ゲスト");
      setEmail(updated.email ?? "");
      const current = getCustomerData();
      if (current) saveCustomerSession(token, updated);
      setSaved(true);
      setTimeout(() => { setSaved(false); setSheet(null); }, 1500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "保存に失敗しました");
    }
  };

  const handleRegisterPasskey = async () => {
    const token = getCustomerToken();
    if (!token) return;
    setPasskeyLoading(true);
    try {
      const { uuid, challenge_json } = await passkeyRegStart(email || undefined, nickname || undefined);
      const options = JSON.parse(challenge_json);
      options.publicKey.challenge = base64urlToBuffer(options.publicKey.challenge);
      options.publicKey.user.id   = base64urlToBuffer(options.publicKey.user.id);
      options.publicKey.excludeCredentials = options.publicKey.excludeCredentials?.map(
        (c: { id: string; type: string }) => ({ ...c, id: base64urlToBuffer(c.id) })
      );
      const credential = await navigator.credentials.create({ publicKey: options.publicKey });
      const res = await passkeyRegFinish(uuid, serializeCredential(credential));
      saveCustomerSession(res.token, res.customer);
      setPasskeyDone(true);
      setPasskeyRegistered(true);
      setTimeout(() => setPasskeyDone(false), 3000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "パスキー登録に失敗しました");
    }
    setPasskeyLoading(false);
  };

  const handleLocate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        listNearbyShops(pos.coords.latitude, pos.coords.longitude)
          .then(data => { setNearbyShops(data); setNearbySheet(true); setLocating(false); })
          .catch(() => setLocating(false));
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleRequest = async () => {
    const token = getCustomerToken();
    if (!token || !requestShopId) return;
    setRequesting(true);
    try {
      const res = await requestBottleKeep(token, { shop_id: requestShopId });
      if (!res.ok) throw new Error("申請に失敗しました");
      setRequestDone(true);
      setTimeout(() => {
        setRequestDone(false);
        setSlidePos(0);
        setSlideDone(false);
        setSheet(null);
        setRequestShopId(null);
      }, 2000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "申請に失敗しました");
    }
    setRequesting(false);
  };

  const handleLogout = async () => {
    const token = getCustomerToken();
    if (token) await customerLogout(token).catch(() => {});
    clearCustomerSession();
    router.push("/auth");
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setAvatarUrl(dataUrl);
      const customer = getCustomerData();
      if (customer) {
        try { localStorage.setItem(`avatar_${customer.id}`, dataUrl); } catch {}
      }
    };
    reader.readAsDataURL(file);
  };

  const unread = (() => {
    if (typeof window === "undefined") return 0;
    let readIds: Set<string>;
    try { readIds = new Set(JSON.parse(localStorage.getItem("notif_read_ids") ?? "[]")); }
    catch { readIds = new Set(); }
    let count = 0;
    for (const b of bottles) {
      if (b.status === "pending") {
        if (!readIds.has(`pending-${b.id}`)) count++;
        continue;
      }
      if (b.expiresIso) {
        const days = Math.floor((new Date(b.expiresIso).getTime() - Date.now()) / 86400000);
        if (days < 0 && !readIds.has(`expired-${b.id}`)) count++;
        else if (days <= 7 && days >= 0 && !readIds.has(`warn7-${b.id}`)) count++;
        else if (days <= 30 && days > 7 && !readIds.has(`warn30-${b.id}`)) count++;
      }
      if (b.keptAtIso) {
        const d = Math.floor((Date.now() - new Date(b.keptAtIso).getTime()) / 86400000);
        if (d <= 7 && !readIds.has(`new-${b.id}`)) count++;
      }
      if (b.lastExtendedIso) {
        const d = Math.floor((Date.now() - new Date(b.lastExtendedIso).getTime()) / 86400000);
        if (d <= 7 && !readIds.has(`extended-${b.id}`)) count++;
      }
    }
    return count;
  })();

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>

      {sheet && <div onClick={() => setSheet(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100 }} />}

      {/* 近くのお店シート */}
      {nearbySheet && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)" }} onClick={() => setNearbySheet(false)} />
          <div style={{ position: "relative", background: "var(--bg-elev)", borderRadius: "24px 24px 0 0", padding: "20px 20px 48px", maxHeight: "70vh", display: "flex", flexDirection: "column" }}>
            <div style={{ width: 40, height: 4, background: "var(--line-2)", borderRadius: 99, margin: "0 auto 16px" }} />
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4, textAlign: "center" }}>近くのお店</div>
            <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", marginBottom: 16 }}>現在地から500m以内</div>
            {nearbyShops.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 0", color: "var(--muted)", fontSize: 14 }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
                近くにお店が見つかりませんでした
              </div>
            ) : (
              <div style={{ overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                {nearbyShops.map(s => (
                  <button
                    key={s.id}
                    onClick={() => { setRequestShopId(s.id); setNearbySheet(false); }}
                    style={{ width: "100%", height: 64, borderRadius: 14, background: requestShopId === s.id ? "rgba(247,179,68,0.15)" : "var(--bg)", border: requestShopId === s.id ? "1px solid var(--gold)" : "1px solid var(--line)", color: "var(--cream)", cursor: "pointer", padding: "0 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}
                  >
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontSize: 15, fontWeight: requestShopId === s.id ? 700 : 500 }}>
                        {requestShopId === s.id && <span style={{ color: "var(--gold)", marginRight: 6 }}>✓</span>}
                        {s.name}
                      </div>
                    </div>
                    <div style={{ fontSize: 13, color: "var(--gold)", fontWeight: 600, flexShrink: 0 }}>
                      {s.distance_km < 1 ? `${Math.round(s.distance_km * 1000)}m` : `${s.distance_km.toFixed(1)}km`}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ボトルキープ申請シート */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 101,
        background: "var(--bg-elev)", borderTop: "1px solid var(--line-2)",
        borderRadius: "24px 24px 0 0", padding: "0 0 40px",
        transform: sheet === "request" ? "translateY(0)" : "translateY(100%)",
        transition: "transform 0.35s cubic-bezier(0.32,0.72,0,1)",
      }}>
        <div style={{ display: "flex", justifyContent: "center", padding: "12px 0 0" }}>
          <div style={{ width: 40, height: 4, borderRadius: 99, background: "var(--line-2)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px 20px" }}>
          <h2 className="serif" style={{ fontSize: 22 }}>ボトルキープ申請</h2>
          <button onClick={closeSheet} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ padding: "0 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={labelStyle}>お店を選んでください</label>
            <button
              onClick={handleLocate}
              disabled={locating}
              style={{ width: "100%", height: 56, borderRadius: 14, background: "var(--bg)", border: `1px solid ${requestShopId ? "var(--gold)" : "var(--line)"}`, color: requestShopId ? "var(--cream)" : "var(--muted)", fontSize: 15, fontWeight: requestShopId ? 600 : 400, cursor: "pointer", textAlign: "left", padding: "0 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <span>{locating ? "位置情報を取得中…" : requestShopId ? (nearbyShops.find(s => s.id === requestShopId)?.name ?? shops.find(s => s.id === requestShopId)?.name ?? "お店を選択") : "タップしてお店を選ぶ"}</span>
              {requestShopId && !locating && <span style={{ fontSize: 12, color: "var(--gold)" }}>変更</span>}
            </button>
          </div>

          {/* 注意書き */}
          <div style={{ background: "rgba(245,166,35,0.06)", border: "1px solid rgba(245,166,35,0.2)", borderRadius: 12, padding: "10px 14px" }}>
            <p style={{ fontSize: 12, color: "var(--cream-dim)", lineHeight: 1.6, margin: 0 }}>
              申請後、スタッフがお会計時に内容を確認して承認します。<br />
              誤って申請した場合はスタッフにお声がけください。
            </p>
          </div>

          {/* スライドで申請 */}
          {requesting ? (
            <div style={{ width: "100%", height: 56, borderRadius: 14, background: "rgba(245,166,35,0.1)", border: "1px solid rgba(245,166,35,0.3)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--gold)", fontSize: 15, fontWeight: 600 }}>
              送信中…
            </div>
          ) : slideDone ? (
            <div style={{ width: "100%", height: 56, borderRadius: 14, background: "var(--success)", display: "flex", alignItems: "center", justifyContent: "center", color: "#0a1a0f", fontSize: 15, fontWeight: 700 }}>
              申請しました
            </div>
          ) : (
            <div
              ref={slideTrackRef}
              style={{
                position: "relative", width: "100%", height: 56, borderRadius: 14,
                background: requestShopId ? "rgba(245,166,35,0.08)" : "var(--bg-elev)",
                border: `1px solid ${requestShopId ? "rgba(245,166,35,0.3)" : "var(--line)"}`,
                overflow: "hidden", userSelect: "none", touchAction: "none",
                opacity: requestShopId ? 1 : 0.4,
              }}
              onMouseMove={e => {
                if (!sliding || !slideTrackRef.current || !requestShopId) return;
                const max = slideTrackRef.current.offsetWidth - 60;
                const pos = Math.max(0, Math.min(e.clientX - slideStartX.current, max));
                setSlidePos(pos);
                if (pos >= max * 0.85) { setSliding(false); setSlideDone(true); handleRequest(); }
              }}
              onMouseUp={() => { setSliding(false); setSlidePos(0); }}
              onMouseLeave={() => { if (sliding) { setSliding(false); setSlidePos(0); } }}
              onTouchMove={e => {
                if (!sliding || !slideTrackRef.current || !requestShopId) return;
                const max = slideTrackRef.current.offsetWidth - 60;
                const pos = Math.max(0, Math.min(e.touches[0].clientX - slideStartX.current, max));
                setSlidePos(pos);
                if (pos >= max * 0.85) { setSliding(false); setSlideDone(true); handleRequest(); }
              }}
              onTouchEnd={() => { setSliding(false); setSlidePos(0); }}
            >
              {/* 進捗フィル */}
              <div style={{
                position: "absolute", left: 0, top: 0, bottom: 0,
                width: slidePos + 56,
                background: "rgba(245,166,35,0.15)",
                transition: sliding ? "none" : "width 0.25s ease",
                pointerEvents: "none",
              }} />
              {/* ラベル */}
              <div style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 14, fontWeight: 600,
                color: requestShopId ? "var(--gold)" : "var(--muted)",
                pointerEvents: "none", letterSpacing: "0.05em",
              }}>
                スライドして申請  →
              </div>
              {/* サム */}
              <div
                style={{
                  position: "absolute",
                  left: slidePos + 4,
                  top: 4, bottom: 4, width: 48,
                  borderRadius: 10,
                  background: requestShopId ? "linear-gradient(180deg,#F7B344,#E0941A)" : "var(--line)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: requestShopId ? "grab" : "not-allowed",
                  transition: sliding ? "none" : "left 0.25s ease",
                  fontSize: 18, color: "#1a1208", fontWeight: 700,
                }}
                onMouseDown={e => {
                  if (!requestShopId) return;
                  e.preventDefault();
                  setSliding(true);
                  slideStartX.current = e.clientX - slidePos;
                }}
                onTouchStart={e => {
                  if (!requestShopId) return;
                  setSliding(true);
                  slideStartX.current = e.touches[0].clientX - slidePos;
                }}
              >
                →
              </div>
            </div>
          )}
        </div>
      </div>

      {/* プロフィールボトムシート */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 101,
        background: "var(--bg-elev)", borderTop: "1px solid var(--line-2)",
        borderRadius: "24px 24px 0 0", padding: "0 0 40px",
        transform: sheet === "profile" ? "translateY(0)" : "translateY(100%)",
        transition: "transform 0.35s cubic-bezier(0.32,0.72,0,1)",
        maxHeight: "85vh", overflowY: "auto",
      }}>
        <div style={{ display: "flex", justifyContent: "center", padding: "12px 0 0" }}>
          <div style={{ width: 40, height: 4, borderRadius: 99, background: "var(--line-2)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px 20px" }}>
          <h2 className="serif" style={{ fontSize: 22 }}>マイページ</h2>
          <button onClick={() => setSheet(null)} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ padding: "0 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          {/* アバター */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div style={{ position: "relative" }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="プロフィール写真" style={{ width: 80, height: 80, borderRadius: 99, objectFit: "cover", border: "2px solid var(--line-2)" }} />
              ) : (
                <div style={{ width: 80, height: 80, borderRadius: 99, background: "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 700, color: "#1a1208", border: "2px solid var(--line-2)" }}>
                  {nickname.charAt(0)}
                </div>
              )}
              <button onClick={() => fileInputRef.current?.click()} style={{ position: "absolute", bottom: 0, right: 0, width: 28, height: 28, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line-2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 14 }}>📷</button>
            </div>
            <button onClick={() => fileInputRef.current?.click()} style={{ background: "rgba(126,184,247,0.08)", border: "1px solid rgba(126,184,247,0.3)", borderRadius: 10, padding: "6px 16px", color: "var(--gold)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>写真を変更する</button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarChange} />
          </div>

          <div>
            <label style={labelStyle}>ニックネーム</label>
            <input value={editNick} onChange={e => setEditNick(e.target.value)} style={inputStyle} placeholder="ニックネームを入力" />
          </div>
          <div>
            <label style={labelStyle}>メールアドレス</label>
            <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} style={inputStyle} placeholder="メールアドレスを入力" />
          </div>

          <button onClick={handleSaveProfile} style={{ width: "100%", height: 52, borderRadius: 14, background: saved ? "var(--success)" : "linear-gradient(180deg,#7EB8F7,#4A7FB5)", color: saved ? "#0a1a0f" : "#0D1117", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", transition: "background 0.3s" }}>
            {saved ? "✓ 保存しました" : "変更を保存する"}
          </button>
          {passkeyRegistered ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(74,200,148,0.08)", border: "1px solid rgba(74,200,148,0.25)", borderRadius: 14, padding: "14px 16px" }}>
              <span style={{ color: "var(--success)", fontSize: 18 }}>🔑</span>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "var(--success)" }}>パスキー登録済み</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>次回から生体認証でログインできます</div>
              </div>
            </div>
          ) : (
            <button onClick={handleRegisterPasskey} disabled={passkeyLoading} style={{ width: "100%", height: 52, borderRadius: 14, background: passkeyDone ? "var(--success)" : "rgba(245,166,35,0.08)", color: passkeyDone ? "#0a1a0f" : "var(--gold)", border: "1px solid rgba(245,166,35,0.3)", fontSize: 15, fontWeight: 600, cursor: "pointer", transition: "background 0.3s" }}>
              {passkeyDone ? "✓ パスキーを登録しました" : passkeyLoading ? "登録中…" : "🔑 このデバイスにパスキーを登録"}
            </button>
          )}
          <button onClick={handleLogout} style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--error)", border: "1px solid rgba(255,159,170,0.3)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
            ログアウト
          </button>
        </div>
      </div>

      {/* ヘッダー */}
      <div style={{ padding: "60px 24px 24px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <KepingLogo size={28} color="var(--gold)" />
          <h1 className="serif" style={{ fontSize: 30, marginTop: 6, lineHeight: 1.2 }}>
            こんばんは、<br />{nickname} さん
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
          <TutorialButton steps={[
            {
              title: "お店を選ぶ",
              desc: "「ボトルキープを申請する」を押してお店を選んでください。位置情報を使って近くのお店が表示されます。",
              visual: <TapVisual label="ボトルキープを申請する" />,
            },
            {
              title: "近くのお店を選択",
              desc: "リストからキープしたいお店をタップして選択してください。距離が表示されます。",
              visual: <ListSelectVisual items={["BAR DEMO  50m", "BAR YOKO  120m", "Club Bar  300m"]} />,
            },
            {
              title: "スライドして申請",
              desc: "お店を選んだら、右にスライドして申請を送信します。スタッフが内容を確認して承認します。",
              visual: <SlideVisual />,
            },
            {
              title: "早見表で確認",
              desc: "申請が承認されるとマイボトルに追加されます。早見表で残量と期限をひと目で確認できます。",
              visual: <ListSelectVisual items={["山崎 12年  65%  〜08.15", "チャミスル  40%  〜06.30"]} />,
            },
          ]} />
          <Link href="/notification" style={{ ...iconBtnStyle, position: "relative", textDecoration: "none" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {unread > 0 && <div style={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 99, background: "var(--error)" }} />}
          </Link>
          <button onClick={() => openSheet("profile")} style={{ width: 40, height: 40, borderRadius: 99, background: avatarUrl ? "transparent" : "var(--gold)", border: "none", cursor: "pointer", padding: 0, overflow: "hidden" }}>
            {avatarUrl ? <img src={avatarUrl} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 16, fontWeight: 700, color: "#1a1208" }}>{nickname.charAt(0)}</span>}
          </button>
        </div>
      </div>

      {/* サマリー */}
      <div style={{ margin: "0 24px 24px", background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 16, padding: "16px 0", display: "flex" }}>
        <div style={sumCellStyle}>
          <div className="serif" style={{ fontSize: 28, color: "var(--cream)" }}>{bottles.filter(b => b.remaining > 0 && b.status === "active").length}</div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>キープ中</div>
        </div>
        <div style={{ width: 1, background: "var(--line)" }} />
        <div style={sumCellStyle}>
          <div className="serif" style={{ fontSize: 28, color: "var(--error)" }}>{bottles.filter(b => b.remaining > 0 && b.daysLeft <= 7).length}</div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>期限間近</div>
        </div>
        <div style={{ width: 1, background: "var(--line)" }} />
        <div style={sumCellStyle}>
          <div className="serif" style={{ fontSize: 28, color: "var(--cream-dim)" }}>{bottles.filter(b => b.remaining === 0).length}</div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>空ボトル</div>
        </div>
      </div>

      {/* ボトル一覧 */}
      <div style={{ padding: "0 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        </div>
        <button
          onClick={() => { setRequestShopId(null); setSheet("request"); }}
          style={{ width: "100%", height: 52, borderRadius: 14, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", color: "var(--gold)", fontSize: 15, fontWeight: 600, cursor: "pointer", marginBottom: 16 }}
        >
          ボトルキープを申請する
        </button>

        {bottles.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 14 }}>
            まだボトルがありません
          </div>
        ) : (() => {
          const now = new Date();
          const pendingBottles = bottles.filter(b => b.status === "pending");
          const activeBottles  = bottles.filter(b =>
            b.status !== "pending" &&
            (!b.expiresIso || new Date(b.expiresIso) > now)
          );
          const shopGroups = activeBottles.reduce<Record<string, UiBottle[]>>((acc, b) => {
            if (!acc[b.shop]) acc[b.shop] = [];
            acc[b.shop].push(b);
            return acc;
          }, {});
          const sortedShops = Object.entries(shopGroups).sort(([a], [b]) => a.localeCompare(b, "ja"));

          return (
            <>
              {/* 早見表 */}
              {activeBottles.length > 0 && (
                <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 16, padding: "16px 20px", marginBottom: 24 }}>
                  <p className="eyebrow" style={{ marginBottom: 12 }}>キープ早見表</p>
                  {sortedShops.map(([shopName, shopBottles], gi) => (
                    <div key={shopName} style={{ marginBottom: gi < sortedShops.length - 1 ? 16 : 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--cream)" }}>{shopName}</span>
                        <span style={{ fontSize: 11, color: "var(--muted)" }}>{shopBottles.length}本</span>
                      </div>
                      {shopBottles.map((b, i) => {
                        const urgent = b.daysLeft < 0 || b.daysLeft <= 7;
                        return (
                          <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: "1px solid var(--line)" }}>
                            <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: "var(--cream)" }}>{b.liquor}</span>
                            <span style={{ fontSize: 13, fontWeight: 700, color: urgent ? "var(--error)" : "var(--cream-dim)", minWidth: 38, textAlign: "right" }}>{b.remaining}%</span>
                            <span style={{ fontSize: 12, color: urgent ? "var(--error)" : "var(--muted)", minWidth: 56, textAlign: "right" }}>
                              {b.daysLeft < 0 ? "期限切れ" : `〜${b.expires.slice(0,4) !== String(new Date().getFullYear()) ? b.expires : b.expires.slice(5)}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  {pendingBottles.length > 0 && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
                      {pendingBottles.map(b => (
                        <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                          <span style={{ flex: 1, fontSize: 13, color: "var(--cream-dim)" }}>{b.shop}</span>
                          <span style={{ fontSize: 11, color: "rgba(126,184,247,0.8)", background: "rgba(126,184,247,0.08)", border: "1px solid rgba(126,184,247,0.25)", borderRadius: 99, padding: "2px 8px" }}>承認待ち</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 詳細カード */}

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {pendingBottles.map(b => (
                  <div key={b.id} style={{ background: "var(--bg-elev)", border: "1px dashed rgba(126,184,247,0.4)", borderRadius: 16, padding: "16px 18px", opacity: 0.8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "rgba(126,184,247,0.9)", background: "rgba(126,184,247,0.1)", border: "1px solid rgba(126,184,247,0.3)", borderRadius: 99, padding: "2px 10px" }}>承認待ち</span>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>{b.kept}</span>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "var(--cream-dim)" }}>{b.shop}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>スタッフが確認中です</div>
                  </div>
                ))}
                {sortedShops.map(([shopName, shopBottles]) => (
                  <div key={shopName}>
                    {shopBottles.length > 1 && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>

                        <p className="eyebrow">あなたのボトル</p>
                        <br></br>

                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--cream-dim)" }}>{shopName}</span>
                        <span style={{ fontSize: 11, color: "var(--muted)", background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 99, padding: "2px 8px" }}>{shopBottles.length}本キープ中</span>
                      </div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {shopBottles.map(b => <BottleCard key={b.id} bottle={b} />)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          );
        })()}
      </div>
    </main>
  );
}

function base64urlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serializeCredential(cred: any) {
  if (!cred) return null;
  return {
    id: cred.id, rawId: bufferToBase64url(cred.rawId), type: cred.type,
    response: {
      clientDataJSON:    bufferToBase64url(cred.response.clientDataJSON),
      attestationObject: cred.response.attestationObject ? bufferToBase64url(cred.response.attestationObject) : undefined,
      authenticatorData: cred.response.authenticatorData ? bufferToBase64url(cred.response.authenticatorData) : undefined,
      signature:         cred.response.signature         ? bufferToBase64url(cred.response.signature)         : undefined,
      userHandle:        cred.response.userHandle        ? bufferToBase64url(cred.response.userHandle)        : undefined,
    },
  };
}

const iconBtnStyle: React.CSSProperties = {
  width: 40, height: 40, borderRadius: 99,
  background: "var(--bg-elev)", border: "1px solid var(--line)",
  color: "var(--cream)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
};
const sumCellStyle: React.CSSProperties = { flex: 1, textAlign: "center" };
const labelStyle: React.CSSProperties = { fontSize: 12, color: "var(--cream-dim)", display: "block", marginBottom: 6 };
const inputStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "var(--bg)", border: "1px solid var(--line)",
  color: "var(--cream)", fontSize: 15, padding: "0 16px", outline: "none", boxSizing: "border-box",
};
