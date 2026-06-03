"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { addDrink, deleteDrink, listShopDrinks, updateShopLocation, staffUpdateEmail, staffPasskeyStatus, staffPasskeyRegStart, staffPasskeyRegFinish, staffLogout } from "@/lib/api";
import { getStaffToken, getStaffShop, saveStaffSession, clearStaffSession } from "@/lib/auth";
import { useRouter } from "next/navigation";
import type { Drink } from "@/lib/types";

const OPTIONS = [1, 2, 3, 6];

function base64urlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const bin    = atob(base64);
  return Uint8Array.from(bin, c =>c.charCodeAt(0));
}

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes  = new Uint8Array(buffer);
  let binary   = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function serializeCredential(cred: any) {
  if (!cred) return null;
  return {
    id:    cred.id,
    rawId: bufferToBase64url(cred.rawId),
    type:  cred.type,
    response: {
      clientDataJSON:    bufferToBase64url(cred.response.clientDataJSON),
      attestationObject: cred.response.attestationObject ? bufferToBase64url(cred.response.attestationObject) : undefined,
    },
  };
}

export default function SettingsPage() {
  const router = useRouter();
  const [selected, setSelected] = useState(3);
  const [saved, setSaved] = useState(false);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [newDrink, setNewDrink] = useState("");
  const [adding, setAdding] = useState(false);
  const [shopName, setShopName] = useState("BAR");
  const [locationStatus, setLocationStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [locationRegistered, setLocationRegistered] = useState(false);
  const [showRemaining, setShowRemaining] = useState(true);
  const [email, setEmail] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailSaved, setEmailSaved] = useState(false);
  const [passkeyRegistered, setPasskeyRegistered] = useState(false);
  const [passkeyStatus, setPasskeyStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  useEffect(() => {
    const savedMonths = localStorage.getItem("keepMonths");
    if (savedMonths) setSelected(parseInt(savedMonths));
    const sr = localStorage.getItem("showRemaining");
    setShowRemaining(sr !== "false");
    if (localStorage.getItem("shopLocationRegistered") === "true") {
      setLocationRegistered(true);
      setLocationStatus("done");
    }
    const shop = getStaffShop();
    if (shop) {
      setShopName(shop.name);
      listShopDrinks(shop.id).then(setDrinks).catch(() => {});
    }
    const token = getStaffToken();
    if (token) {
      staffPasskeyStatus(token).then(s => {
        setPasskeyRegistered(s.registered);
        setEmail(s.email ?? "");
      }).catch(() => {});
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem("keepMonths", String(selected));
    setSaved(true);
    setTimeout(() =>setSaved(false), 2000);
  };

  const handleToggleRemaining = (val: boolean) => {
    setShowRemaining(val);
    localStorage.setItem("showRemaining", String(val));
  };

  const handleAddDrink = async () => {
    const token = getStaffToken();
    if (!token || !newDrink.trim()) return;
    setAdding(true);
    try {
      const drink = await addDrink(token, newDrink.trim());
      setDrinks(prev =>[...prev, drink].sort((a, b) =>a.name.localeCompare(b.name)));
      setNewDrink("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "追加に失敗しました");
    }
    setAdding(false);
  };

  const handleRegisterLocation = () => {
    const token = getStaffToken();
    if (!token) return;
    setLocationStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          await updateShopLocation(token, pos.coords.latitude, pos.coords.longitude);
          setLocationStatus("done");
          setLocationRegistered(true);
          localStorage.setItem("shopLocationRegistered", "true");
        } catch {
          setLocationStatus("error");
        }
      },
      () =>setLocationStatus("error"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleDeleteDrink = async (id: number) => {
    const token = getStaffToken();
    if (!token) return;
    await deleteDrink(token, id).catch(() => {});
    setDrinks(prev =>prev.filter(d =>d.id !== id));
  };

  const handleSaveEmail = async () => {
    const token = getStaffToken();
    if (!token || !email.trim()) return;
    setEmailSaving(true);
    try {
      await staffUpdateEmail(token, email.trim());
      setEmailSaved(true);
      setTimeout(() =>setEmailSaved(false), 2000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "メール保存に失敗しました");
    }
    setEmailSaving(false);
  };

  const handleRegisterPasskey = async () => {
    const token = getStaffToken();
    if (!token) return;
    setPasskeyStatus("loading");
    try {
      const startRes = await staffPasskeyRegStart(token);
      const options = JSON.parse(startRes.challenge_json);
      options.publicKey.challenge = base64urlToBuffer(options.publicKey.challenge);
      options.publicKey.user.id   = base64urlToBuffer(options.publicKey.user.id);
      options.publicKey.excludeCredentials = options.publicKey.excludeCredentials?.map(
        (c: { id: string; type: string }) =>({ ...c, id: base64urlToBuffer(c.id) })
      );
      const credential = await navigator.credentials.create({ publicKey: options.publicKey });
      const authRes = await staffPasskeyRegFinish(token, startRes.uuid, serializeCredential(credential));
      saveStaffSession(authRes.token, authRes.shop);
      setPasskeyRegistered(true);
      setPasskeyStatus("done");
    } catch (e) {
      console.error(e);
      setPasskeyStatus("error");
    }
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      {saved && (
        <div style={{ position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)", background: "var(--success)", color: "#0a1a0f", borderRadius: 99, padding: "10px 20px", fontWeight: 700, fontSize: 14, zIndex: 100, boxShadow: "0 4px 20px rgba(74,200,148,0.4)", whiteSpace: "nowrap" }}>
           設定を保存しました
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <p className="eyebrow">STAFF · {shopName}</p>
          <h1 className="serif" style={{ fontSize: 26, marginTop: 4 }}>設定</h1>
        </div>
        <Link href="/admin/dashboard" style={{ width: 36, height: 36, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "var(--cream)", fontSize: 16 }}>←</Link>
      </div>

      {/* ログイン設定 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>ログイン設定</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          メールアドレスを登録するとパスキーやメールリンクでログインできます。
        </p>
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>メールアドレス</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={email}
              onChange={e =>setEmail(e.target.value)}
              type="email"
              placeholder="admin@yourbar.com"
              style={{ flex: 1, height: 52, borderRadius: 14, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 15, padding: "0 16px", outline: "none" }}
            />
            <button
              onClick={handleSaveEmail}
              disabled={emailSaving || !email.trim()}
              style={{ height: 52, padding: "0 20px", borderRadius: 14, background: emailSaved ? "rgba(74,200,148,0.15)" : "linear-gradient(180deg,#F7B344,#E0941A)", color: emailSaved ? "var(--success)" : "#1a1208", border: emailSaved ? "1px solid var(--success)" : "none", fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: !email.trim() ? 0.5 : 1, whiteSpace: "nowrap" }}
            >
              {emailSaved ? " 保存済" : emailSaving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
        <button
          onClick={handleRegisterPasskey}
          disabled={passkeyStatus === "loading"}
          style={{ width: "100%", height: 52, borderRadius: 14, background: passkeyRegistered ? "rgba(74,200,148,0.15)" : "var(--bg)", border: `1px solid ${passkeyRegistered ? "var(--success)" : passkeyStatus === "error" ? "rgba(255,159,170,0.4)" : "var(--line)"}`, color: passkeyRegistered ? "var(--success)" : passkeyStatus === "error" ? "var(--error)" : "var(--cream)", fontSize: 15, fontWeight: 600, cursor: passkeyStatus === "loading" ? "not-allowed" : "pointer" }}
        >
          {passkeyStatus === "loading" ? "登録中…" : passkeyRegistered ? " パスキー登録済み（再登録）" : passkeyStatus === "error" ? " 登録失敗（再試行）" : " パスキーを登録する"}
        </button>
      </div>

      {/* キープ期間設定 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>来店時の更新期間</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          「また来てくださいましたか？」ボタンを押したときに期限を何ヶ月延長するか設定します。
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 20 }}>
          {OPTIONS.map(m =>(
            <button key={m} onClick={() =>setSelected(m)} style={{ height: 72, borderRadius: 16, background: selected === m ? "rgba(245,166,35,0.15)" : "var(--bg)", border: `2px solid ${selected === m ? "var(--gold)" : "var(--line)"}`, color: selected === m ? "var(--gold)" : "var(--cream-dim)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <span style={{ fontSize: 22, fontWeight: 700, fontFamily: "var(--serif)" }}>{m}</span>
              <span style={{ fontSize: 11 }}>ヶ月</span>
            </button>
          ))}
        </div>
        <button onClick={handleSave} style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
           保存する
        </button>
      </div>

      {/* 残量表示設定 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>残量の表示</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          ボトル一覧に残量（%）を表示するかどうかを設定します。
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[{ val: true, label: "表示する" }, { val: false, label: "非表示" }].map(o =>(
            <button
              key={String(o.val)}
              onClick={() =>handleToggleRemaining(o.val)}
              style={{ height: 64, borderRadius: 14, background: showRemaining === o.val ? "rgba(245,166,35,0.15)" : "var(--bg)", border: `2px solid ${showRemaining === o.val ? "var(--gold)" : "var(--line)"}`, color: showRemaining === o.val ? "var(--gold)" : "var(--cream-dim)", cursor: "pointer", fontWeight: showRemaining === o.val ? 700 : 400, fontSize: 14 }}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* 店舗の場所登録 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>店舗の場所</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          登録するとお客さんが「近くのお店」機能でこのお店を見つけられるようになります。
        </p>
        {locationRegistered ? (
          <div>
            <div style={{ width: "100%", height: 52, borderRadius: 14, background: "rgba(74,200,148,0.15)", border: "1px solid var(--success)", color: "var(--success)", fontSize: 15, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
              登録済み
            </div>
            <button
              onClick={() => { setLocationRegistered(false); setLocationStatus("idle"); localStorage.removeItem("shopLocationRegistered"); }}
              style={{ width: "100%", marginTop: 8, background: "none", border: "none", color: "var(--muted)", fontSize: 12, cursor: "pointer", textDecoration: "underline" }}
            >
              場所を更新する
            </button>
          </div>
        ) : (
          <button
            onClick={handleRegisterLocation}
            disabled={locationStatus === "loading"}
            style={{ width: "100%", height: 52, borderRadius: 14, background: locationStatus === "error" ? "var(--bg)" : "var(--bg)", border: `1px solid ${locationStatus === "error" ? "rgba(255,159,170,0.4)" : "var(--line)"}`, color: locationStatus === "error" ? "var(--error)" : "var(--cream)", fontSize: 15, fontWeight: 600, cursor: locationStatus === "loading" ? "not-allowed" : "pointer" }}
          >
            {locationStatus === "loading" ? "取得中…" : locationStatus === "error" ? "取得に失敗しました（再試行）" : "現在地を店舗として登録する"}
          </button>
        )}
      </div>

      {/* 取り扱い酒管理 */}
      <div style={{ background: "var(--bg-elev)", border: "1px solid var(--line)", borderRadius: 20, padding: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>取り扱い酒の管理</h2>
        <p style={{ fontSize: 13, color: "var(--cream-dim)", lineHeight: 1.6, marginBottom: 20 }}>
          登録したお酒はボトルキープ申請・登録時のリストに表示されます。
        </p>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input
            value={newDrink}
            onChange={e =>setNewDrink(e.target.value)}
            onKeyDown={e =>e.key === "Enter" && handleAddDrink()}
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
        {drinks.length === 0 ? (
          <div style={{ textAlign: "center", padding: "24px 0", color: "var(--muted)", fontSize: 13 }}>まだ登録されていません</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {drinks.map(d =>(
              <div key={d.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 12, padding: "12px 16px" }}>
                <span style={{ fontSize: 14, fontWeight: 500 }}>{d.name}</span>
                <button onClick={() => handleDeleteDrink(d.id)} style={{ height: 32, padding: "0 12px", borderRadius: 8, background: "rgba(255,159,170,0.08)", border: "1px solid rgba(255,159,170,0.2)", color: "var(--error)", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>削除</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 10 }}>
        <Link href="/admin/dashboard" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--cream-dim)", border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>
          ダッシュボードに戻る
        </Link>
        <button
          onClick={async () => {
            const token = getStaffToken();
            if (token) await staffLogout(token).catch(() => {});
            clearStaffSession();
            router.push("/admin");
          }}
          style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", color: "var(--error)", border: "1px solid rgba(255,159,170,0.3)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
        >
          ログアウト
        </button>
      </div>
    </main>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 12, color: "var(--cream-dim)", display: "block", marginBottom: 6,
};
