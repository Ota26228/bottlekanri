"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import BottleCard from "@/components/BottleCard";
import Link from "next/link";
import { getMyBottles, updateProfile, customerLogout, passkeyRegStart, passkeyRegFinish, getPasskeyStatus, requestBottleKeep, listShops, listShopDrinks } from "@/lib/api";
import { getCustomerToken, getCustomerData, saveCustomerSession, clearCustomerSession } from "@/lib/auth";
import type { MyBottleItem } from "@/lib/api";
import type { Shop, Drink } from "@/lib/types";

type UiBottle = {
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
    liquor:    b.drink_name ?? "不明",
    customer:  "—",
    shop:      b.shop_name,
    remaining: b.remaining_percent,
    kept:      formatDate(b.kept_at),
    expires:   formatDate(b.expires_at),
    daysLeft,
    accent:    "whisky",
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
  const [requestDrinkId, setRequestDrinkId]   = useState<string>("");
  const [requestRemaining, setRequestRemaining] = useState(80);
  const [requesting, setRequesting]           = useState(false);
  const [requestDone, setRequestDone]         = useState(false);
  const [shops, setShops]                     = useState<Shop[]>([]);
  const [shopDrinks, setShopDrinks]           = useState<Drink[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token    = getCustomerToken();
    const customer = getCustomerData();
    if (!token) { router.push("/auth"); return; }

    if (customer) {
      const name = customer.display_name ?? customer.email ?? "ゲスト";
      setNickname(name);
      setEmail(customer.email ?? "");
    }

    getMyBottles(token)
      .then(data => setBottles(data.map(toUiBottle)))
      .catch(() => { clearCustomerSession(); router.push("/auth"); });

    getPasskeyStatus(token)
      .then(data => setPasskeyRegistered(data.registered))
      .catch(() => {});

    listShops().then(setShops).catch(() => {});
  }, [router]);

  const openSheet = (s: Sheet) => {
    if (s === "profile") { setEditNick(nickname); setEditEmail(email); }
    setSheet(s);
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

  const handleShopSelect = async (shopId: number) => {
    setRequestShopId(shopId);
    setRequestDrinkId("");
    setShopDrinks([]);
    if (shopId) {
      const drinks = await listShopDrinks(shopId).catch(() => [] as Drink[]);
      setShopDrinks(drinks);
    }
  };

  const handleRequest = async () => {
    const token = getCustomerToken();
    if (!token || !requestShopId || !requestDrinkId) return;
    setRequesting(true);
    const drinkName = shopDrinks.find(d => String(d.id) === requestDrinkId)?.name ?? requestDrinkId;
    try {
      const res = await requestBottleKeep(token, {
        shop_id: requestShopId,
        drink_name: drinkName,
        remaining_percent: requestRemaining,
      });
      if (!res.ok) throw new Error("申請に失敗しました");
      setRequestDone(true);
      setTimeout(() => {
        setRequestDone(false);
        setSheet(null);
        setRequestShopId(null);
        setRequestDrinkId("");
        setRequestRemaining(80);
        setShopDrinks([]);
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
    reader.onload = ev => setAvatarUrl(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const unread = 0;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>

      {sheet && <div onClick={() => setSheet(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100 }} />}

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
          <button onClick={() => setSheet(null)} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ padding: "0 24px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <label style={labelStyle}>お店 *</label>
            <select
              value={requestShopId ?? ""}
              onChange={e => handleShopSelect(parseInt(e.target.value))}
              style={{ ...inputStyle, appearance: "none" }}
            >
              <option value="">お店を選んでください</option>
              {shops.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>お酒 *</label>
            <select
              value={requestDrinkId}
              onChange={e => setRequestDrinkId(e.target.value)}
              disabled={!requestShopId || shopDrinks.length === 0}
              style={{ ...inputStyle, appearance: "none", opacity: (!requestShopId || shopDrinks.length === 0) ? 0.5 : 1 }}
            >
              <option value="">
                {!requestShopId ? "先にお店を選んでください" : shopDrinks.length === 0 ? "このお店にお酒が登録されていません" : "お酒を選んでください"}
              </option>
              {shopDrinks.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>残量</label>
              <span style={{ fontSize: 20, fontWeight: 700, color: "var(--cream)" }}>{requestRemaining}%</span>
            </div>
            <input
              type="range" min={0} max={100} step={10}
              value={requestRemaining}
              onChange={e => setRequestRemaining(parseInt(e.target.value))}
              style={{ width: "100%", accentColor: "var(--gold)" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
              <span>0%</span><span>50%</span><span>100%</span>
            </div>
          </div>
          <button
            onClick={handleRequest}
            disabled={!requestShopId || !requestDrinkId || requesting || requestDone}
            style={{
              width: "100%", height: 56, borderRadius: 14, border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer",
              background: requestDone ? "var(--success)" : "linear-gradient(180deg,#F7B344,#E0941A)",
              color: requestDone ? "#0a1a0f" : "#1a1208",
              opacity: (!requestShopId || !requestDrinkId || requesting) ? 0.6 : 1,
            }}
          >
            {requestDone ? "✓ 申請しました！お店の承認をお待ちください" : requesting ? "送信中…" : "ボトルキープを申請する"}
          </button>
          <p style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", marginTop: -8 }}>
            お会計時にスタッフが承認するとマイボトルに表示されます
          </p>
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
          <p className="eyebrow">My Cellar</p>
          <h1 className="serif" style={{ fontSize: 32, marginTop: 4, lineHeight: 1.2 }}>
            こんばんは、<br />{nickname} さん
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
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
          <div className="serif" style={{ fontSize: 28, color: "var(--cream)" }}>{bottles.filter(b => b.remaining > 0).length}</div>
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
          <p className="eyebrow">あなたのボトル</p>
          <span style={{ fontSize: 11, color: "var(--muted)" }}>{bottles.length}本</span>
        </div>
        <button
          onClick={() => { setRequestShopId(null); setRequestDrinkId(""); setRequestRemaining(80); setShopDrinks([]); setSheet("request"); }}
          style={{ width: "100%", height: 52, borderRadius: 14, background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", color: "var(--gold)", fontSize: 15, fontWeight: 600, cursor: "pointer", marginBottom: 16 }}
        >
          🍾 ボトルキープを申請する
        </button>
        {bottles.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 14 }}>
            まだボトルがありません
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {bottles.map(b => <BottleCard key={b.id} bottle={b} />)}
          </div>
        )}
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
