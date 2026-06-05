"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { staffLogin, staffPasskeyLoginStart, staffPasskeyLoginFinish, staffSendMagicLink, staffPasskeyAvailable } from "@/lib/api";
import { saveStaffSession } from "@/lib/auth";

function base64urlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const bin    = atob(base64);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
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
      authenticatorData: cred.response.authenticatorData ? bufferToBase64url(cred.response.authenticatorData) : undefined,
      signature:         cred.response.signature         ? bufferToBase64url(cred.response.signature)         : undefined,
      userHandle:        cred.response.userHandle        ? bufferToBase64url(cred.response.userHandle)        : undefined,
    },
  };
}

export default function AdminPage() {
  const router = useRouter();
  const [shopName, setShopName]     = useState("");
  const [password, setPassword]     = useState("");
  const [shake, setShake]           = useState(false);
  const [loading, setLoading]       = useState(false);
  const [mode, setMode]             = useState<"pin" | "email">("pin");
  const [emailInput, setEmailInput] = useState("");
  const [emailSent, setEmailSent]   = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passkeyError, setPasskeyError] = useState("");
  const [passkeyAvail, setPasskeyAvail] = useState(false);
  const [error, setError]           = useState("");

  useEffect(() => {
    staffPasskeyAvailable()
      .then(r => setPasskeyAvail(r.available))
      .catch(() => {});
  }, []);

  const handleLogin = async () => {
    if (loading) return;
    if (!shopName.trim()) { setError("お店の名前を入力してください"); return; }
    if (!password.trim()) { setError("パスワードを入力してください"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await staffLogin(password.trim(), shopName.trim());
      saveStaffSession(res.token, res.shop);
      router.push("/admin/dashboard");
    } catch (e) {
      setShake(true);
      setError(e instanceof Error ? e.message : "ログインに失敗しました");
      setTimeout(() => { setShake(false); setLoading(false); }, 600);
    }
  };

  const handlePasskeyLogin = async () => {
    setLoading(true);
    setPasskeyError("");
    try {
      const { session_id, challenge_json } = await staffPasskeyLoginStart();
      const options = JSON.parse(challenge_json);
      options.publicKey.challenge = base64urlToBuffer(options.publicKey.challenge);
      options.publicKey.allowCredentials = options.publicKey.allowCredentials?.map(
        (c: { id: string; type: string }) => ({ ...c, id: base64urlToBuffer(c.id) })
      );
      const credential = await navigator.credentials.get({ publicKey: options.publicKey });
      const res = await staffPasskeyLoginFinish(session_id, serializeCredential(credential));
      saveStaffSession(res.token, res.shop);
      router.push("/admin/dashboard");
    } catch {
      setPasskeyError("パスキー認証に失敗しました");
      setLoading(false);
    }
  };

  const handleSendMagicLink = async () => {
    if (!emailInput.trim()) return;
    setLoading(true);
    setEmailError("");
    try {
      const res = await staffSendMagicLink(emailInput.trim());
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "エラーが発生しました" }));
        setEmailError(data.error ?? "エラーが発生しました");
      } else {
        setEmailSent(true);
      }
    } catch {
      setEmailError("送信に失敗しました");
    }
    setLoading(false);
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", height: 52, borderRadius: 14,
    background: "var(--bg-elev)", border: "1px solid var(--line)",
    color: "var(--cream)", fontSize: 15, padding: "0 16px",
    outline: "none", boxSizing: "border-box",
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      <div style={{ marginBottom: 32 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(245,166,35,0.1)", border: "1px solid rgba(245,166,35,0.3)", borderRadius: 99, padding: "4px 12px", marginBottom: 16 }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: "var(--gold)", display: "block" }} />
          <span style={{ fontSize: 11, color: "var(--gold)", fontWeight: 600, letterSpacing: "0.1em" }}>STAFF MODE</span>
        </div>
        <h1 className="serif" style={{ fontSize: 30, marginBottom: 6 }}>スタッフログイン</h1>
        <p style={{ fontSize: 13, color: "var(--cream-dim)" }}>
          {mode === "pin" ? "お店の名前とパスワードを入力" : "登録済みのメールアドレスを入力"}
        </p>
      </div>

      {mode === "pin" ? (
        <>
          {/* ログインフォーム */}
          <div style={{ maxWidth: 340, margin: "0 auto 24px", display: "flex", flexDirection: "column", gap: 12, animation: shake ? "shake 0.6s ease" : "none" }}>
            <input
              value={shopName}
              onChange={e => { setShopName(e.target.value); setError(""); }}
              placeholder="お店の名前"
              autoFocus
              style={inputStyle}
            />
            <input
              value={password}
              onChange={e => { setPassword(e.target.value); setError(""); }}
              onKeyDown={e => e.key === "Enter" && handleLogin()}
              placeholder="パスワード"
              type="password"
              style={inputStyle}
            />
            {error && (
              <p style={{ fontSize: 13, color: "var(--error)", margin: 0 }}>{error}</p>
            )}
            <button
              onClick={handleLogin}
              disabled={loading}
              style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}
            >
              {loading ? "ログイン中…" : "ログインする"}
            </button>
          </div>

          {/* 他のログイン方法 */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 280, margin: "0 auto" }}>
            {passkeyAvail && (
              <>
                {passkeyError && (
                  <p style={{ fontSize: 12, color: "var(--error)", textAlign: "center", margin: 0 }}>{passkeyError}</p>
                )}
                <button
                  onClick={handlePasskeyLogin}
                  disabled={loading}
                  style={{ width: "100%", height: 52, borderRadius: 14, background: "var(--bg-elev)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
                >
                  パスキーでログイン
                </button>
              </>
            )}
            <button
              onClick={() => setMode("email")}
              style={{ width: "100%", height: 52, borderRadius: 14, background: "transparent", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 14, cursor: "pointer" }}
            >
              メールリンクでログイン
            </button>
          </div>
        </>
      ) : (
        <div style={{ maxWidth: 340, margin: "0 auto" }}>
          {emailSent ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <h2 className="serif" style={{ fontSize: 22, marginBottom: 8 }}>メールを送信しました</h2>
              <p style={{ fontSize: 14, color: "var(--cream-dim)", lineHeight: 1.6 }}>
                {emailInput} 宛にログインリンクを送りました。<br />メールを確認してください。
              </p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, color: "var(--cream-dim)", display: "block", marginBottom: 6 }}>メールアドレス</label>
                <input
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSendMagicLink()}
                  type="email"
                  placeholder="admin@yourbar.com"
                  autoFocus
                  style={{ width: "100%", height: 52, borderRadius: 14, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--cream)", fontSize: 15, padding: "0 16px", outline: "none", boxSizing: "border-box" }}
                />
                {emailError && <p style={{ fontSize: 12, color: "var(--error)", marginTop: 6 }}>{emailError}</p>}
              </div>
              <button
                onClick={handleSendMagicLink}
                disabled={loading || !emailInput.trim()}
                style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", marginBottom: 12, opacity: !emailInput.trim() ? 0.5 : 1 }}
              >
                {loading ? "送信中…" : "ログインリンクを送る"}
              </button>
            </>
          )}
          <button
            onClick={() => { setMode("pin"); setEmailSent(false); setEmailError(""); }}
            style={{ width: "100%", height: 44, borderRadius: 14, background: "transparent", border: "1px solid var(--line)", color: "var(--cream-dim)", fontSize: 14, cursor: "pointer" }}
          >
            PINでログイン
          </button>
        </div>
      )}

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
