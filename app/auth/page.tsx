"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  sendMagicLink,
  passkeyLoginStart, passkeyLoginFinish,
  passkeyRegStart,  passkeyRegFinish,
} from "@/lib/api";
import { saveCustomerSession } from "@/lib/auth";

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail]           = useState("");
  const [regEmail, setRegEmail]     = useState("");
  const [regName, setRegName]       = useState("");
  const [sent, setSent]             = useState(false);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState<string | null>(null);

  const handleMagicLink = async () => {
    if (!email) return;
    setLoading(true);
    setError(null);
    try {
      const res = await sendMagicLink(email);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "送信に失敗しました");
      }
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setLoading(false);
  };

  const handlePasskeyLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { session_id, challenge_json } = await passkeyLoginStart();
      const options = JSON.parse(challenge_json);
      options.publicKey.challenge = base64urlToBuffer(options.publicKey.challenge);
      options.publicKey.allowCredentials = options.publicKey.allowCredentials?.map(
        (c: { id: string; type: string }) => ({ ...c, id: base64urlToBuffer(c.id) })
      );
      const credential = await navigator.credentials.get({ publicKey: options.publicKey });
      const res = await passkeyLoginFinish(session_id, serializeCredential(credential));
      saveCustomerSession(res.token, res.customer);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "パスキーログインに失敗しました");
    }
    setLoading(false);
  };

  const handlePasskeyRegister = async () => {
    setLoading(true);
    setError(null);
    try {
      const { uuid, challenge_json } = await passkeyRegStart(regEmail || undefined, regName || undefined);
      const options = JSON.parse(challenge_json);
      options.publicKey.challenge = base64urlToBuffer(options.publicKey.challenge);
      options.publicKey.user.id   = base64urlToBuffer(options.publicKey.user.id);
      options.publicKey.excludeCredentials = options.publicKey.excludeCredentials?.map(
        (c: { id: string; type: string }) => ({ ...c, id: base64urlToBuffer(c.id) })
      );
      const credential = await navigator.credentials.create({ publicKey: options.publicKey });
      const res = await passkeyRegFinish(uuid, serializeCredential(credential));
      saveCustomerSession(res.token, res.customer);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "パスキー登録に失敗しました");
    }
    setLoading(false);
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "60px 24px 40px" }}>

      {/* ブランド */}
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <div style={{ width: 56, height: 56, borderRadius: 99, background: "linear-gradient(180deg,#F7B344,#E0941A)", margin: "0 auto 16px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="#1a1208" strokeWidth={1.8} strokeLinecap="round">
            <path d="M9 2h6v5c0 1 .5 2 1.5 3 2 2 3 4 3 7v4a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2v-4c0-3 1-5 3-7C8.5 9 9 8 9 7z"/>
          </svg>
        </div>
        <h1 className="serif" style={{ fontSize: 36, marginBottom: 4 }}>Bottlekeep</h1>
        <p className="eyebrow" style={{ letterSpacing: "0.3em" }}>YOUR CELLAR, ANYWHERE</p>
      </div>

      {/* エラー */}
      {error && (
        <div style={{ background: "rgba(255,159,170,0.1)", border: "1px solid rgba(255,159,170,0.4)", borderRadius: 14, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "var(--error)" }}>
          {error}
        </div>
      )}

      {/* セクション1：パスキー */}
      <div style={sectionStyle}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
          <div style={numStyle}>01</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>既存ユーザー</div>
            <div style={{ fontSize: 12, color: "var(--cream-dim)" }}>ワンタップでログイン</div>
          </div>
        </div>
        <button onClick={handlePasskeyLogin} disabled={loading} style={btnPrimaryStyle}>
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#1a1208" strokeWidth={2} strokeLinecap="round">
            <rect x={3} y={11} width={18} height={11} rx={2}/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          パスキーでログイン
        </button>
        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>✓ Face ID / Touch ID 対応</p>
      </div>

      <div style={dividerStyle}>または</div>

      {/* セクション2：メールリンク */}
      <div style={sectionStyle}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
          <div style={numStyle}>02</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>メールリンク</div>
            <div style={{ fontSize: 12, color: "var(--cream-dim)" }}>新規 / ログイン 両対応</div>
          </div>
        </div>
        {sent ? (
          <div style={{ display: "flex", gap: 12, alignItems: "center", background: "rgba(74,200,148,0.08)", border: "1px solid rgba(74,200,148,0.25)", borderRadius: 14, padding: 16 }}>
            <span style={{ color: "var(--success)", fontSize: 20 }}>✓</span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>送信しました</div>
              <div style={{ fontSize: 12, color: "var(--cream-dim)", marginTop: 2 }}>{email} のメールをご確認ください</div>
            </div>
          </div>
        ) : (
          <>
            <input style={inputStyle} type="email" placeholder="you@bar.tokyo" value={email} onChange={e => setEmail(e.target.value)} />
            <button style={{ ...btnSecondaryStyle, marginTop: 10 }} disabled={!email || loading} onClick={handleMagicLink}>
              {loading ? "送信中…" : "マジックリンクを送信 →"}
            </button>
          </>
        )}
      </div>

      <div style={dividerStyle}>または</div>

      {/* セクション3：新規登録（パスキー） */}
      <div style={sectionStyle}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
          <div style={numStyle}>03</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>新規登録</div>
            <div style={{ fontSize: 12, color: "var(--cream-dim)" }}>パスキーをこのスマホに保存</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input style={inputStyle} type="text" placeholder="ニックネーム（任意）" value={regName} onChange={e => setRegName(e.target.value)} />
          <input style={inputStyle} type="email" placeholder="メールアドレス（任意）" value={regEmail} onChange={e => setRegEmail(e.target.value)} />
          <button style={btnGhostStyle} disabled={loading} onClick={handlePasskeyRegister}>
            パスキーを作成 +
          </button>
        </div>
      </div>

      <div style={{ marginTop: 24, textAlign: "center" }}>
        <Link href="/" style={{ color: "var(--gold)", fontSize: 14, textDecoration: "none" }}>← ホームに戻る</Link>
      </div>
    </main>
  );
}

// WebAuthn ヘルパー
function base64urlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes  = new Uint8Array(buffer);
  let binary   = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serializeCredential(cred: any) {
  if (!cred) return null;
  return {
    id:       cred.id,
    rawId:    bufferToBase64url(cred.rawId),
    type:     cred.type,
    response: {
      clientDataJSON:    bufferToBase64url(cred.response.clientDataJSON),
      attestationObject: cred.response.attestationObject
        ? bufferToBase64url(cred.response.attestationObject) : undefined,
      authenticatorData: cred.response.authenticatorData
        ? bufferToBase64url(cred.response.authenticatorData) : undefined,
      signature: cred.response.signature
        ? bufferToBase64url(cred.response.signature) : undefined,
      userHandle: cred.response.userHandle
        ? bufferToBase64url(cred.response.userHandle) : undefined,
    },
  };
}

const sectionStyle: React.CSSProperties = {
  background: "var(--bg-elev)", border: "1px solid var(--line)",
  borderRadius: 20, padding: 20, marginBottom: 12,
};
const numStyle: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 99,
  background: "var(--gold-soft)", border: "1px solid rgba(245,166,35,0.3)",
  color: "var(--gold)", display: "flex", alignItems: "center",
  justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0,
};
const btnPrimaryStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "linear-gradient(180deg,#F7B344,#E0941A)",
  color: "#1a1208", border: "none", fontSize: 15, fontWeight: 600,
  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
};
const btnSecondaryStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "var(--bg-soft)", color: "var(--cream)",
  border: "1px solid var(--line)", fontSize: 15, fontWeight: 600, cursor: "pointer",
};
const btnGhostStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "transparent", color: "var(--cream)",
  border: "1px solid var(--line-2)", fontSize: 15, fontWeight: 600, cursor: "pointer",
};
const inputStyle: React.CSSProperties = {
  width: "100%", height: 52, borderRadius: 14,
  background: "var(--bg)", border: "1px solid var(--line)",
  color: "var(--cream)", fontSize: 15, padding: "0 16px", outline: "none",
};
const dividerStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 12,
  fontSize: 10, letterSpacing: "0.18em",
  textTransform: "uppercase", color: "var(--muted)", margin: "12px 0",
};
