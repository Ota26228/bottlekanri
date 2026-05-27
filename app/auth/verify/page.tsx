"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { verifyMagicLink } from "@/lib/api";
import { saveCustomerSession } from "@/lib/auth";

function VerifyContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus]   = useState<"loading" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) { setStatus("error"); setMessage("トークンが見つかりません"); return; }

    verifyMagicLink(token)
      .then(res => {
        saveCustomerSession(res.token, res.customer);
        router.replace("/");
      })
      .catch(e => {
        setStatus("error");
        setMessage(e instanceof Error ? e.message : "リンクが無効または期限切れです");
      });
  }, [router, searchParams]);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, padding: 24 }}>
      {status === "loading" ? (
        <>
          <div style={{ fontSize: 40 }}>⏳</div>
          <p style={{ color: "var(--cream-dim)", fontSize: 15 }}>ログイン中…</p>
        </>
      ) : (
        <>
          <div style={{ fontSize: 40 }}>❌</div>
          <p style={{ color: "var(--error)", fontSize: 15 }}>{message}</p>
          <button onClick={() => router.push("/auth")} style={{ marginTop: 8, background: "none", border: "none", color: "var(--gold)", fontSize: 14, cursor: "pointer" }}>
            ← ログインページへ戻る
          </button>
        </>
      )}
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <main style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: "var(--cream-dim)" }}>読み込み中…</p>
      </main>
    }>
      <VerifyContent />
    </Suspense>
  );
}
