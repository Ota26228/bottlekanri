"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { staffVerifyMagicLink } from "@/lib/api";
import { saveStaffSession } from "@/lib/auth";
import { Suspense } from "react";

function VerifyContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setErrorMsg("トークンが見つかりません");
      setStatus("error");
      return;
    }
    staffVerifyMagicLink(token)
      .then(res => {
        saveStaffSession(res.token, res.shop);
        router.replace("/admin/dashboard");
      })
      .catch(e => {
        setErrorMsg(e instanceof Error ? e.message : "リンクが無効または期限切れです");
        setStatus("error");
      });
  }, [params, router]);

  if (status === "loading") {
    return (
      <main style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}></div>
          <p style={{ color: "var(--cream-dim)" }}>認証中…</p>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ textAlign: "center", maxWidth: 320 }}>
        <h1 className="serif" style={{ fontSize: 22, marginBottom: 8 }}>ログインできませんでした</h1>
        <p style={{ fontSize: 14, color: "var(--cream-dim)", marginBottom: 24 }}>{errorMsg}</p>
        <button
          onClick={() =>router.push("/admin")}
          style={{ width: "100%", height: 52, borderRadius: 14, background: "linear-gradient(180deg,#F7B344,#E0941A)", color: "#1a1208", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer" }}
        >
          ログイン画面に戻る
        </button>
      </div>
    </main>
  );
}

export default function AdminVerifyPage() {
  return (
    <Suspense>
      <VerifyContent />
    </Suspense>
  );
}
