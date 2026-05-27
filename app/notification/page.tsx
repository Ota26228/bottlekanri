"use client";
import { useState } from "react";
import Link from "next/link";

const initialNotifications = [
  { id: 1, type: "warn", message: "Hibiki Harmony の期限まであと6日です", time: "1時間前", read: false },
  { id: 2, type: "info", message: "Roku Gin の期限が切れました", time: "3日前", read: false },
  { id: 3, type: "ok",   message: "Yamazaki 12 がキープされました", time: "2026.04.12", read: true },
];

export default function NotificationPage() {
  const [notifications, setNotifications] = useState(initialNotifications);

  const handleRead = (id: number) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleReadAll = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const unread = notifications.filter(n => !n.read).length;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>

      {/* ヘッダー */}
      <div style={{ padding: "60px 24px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 className="serif" style={{ fontSize: 28 }}>通知</h1>
          {unread > 0 && (
            <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
              未読 {unread} 件
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {unread > 0 && (
            <button
              onClick={handleReadAll}
              style={{
                background: "rgba(245,166,35,0.08)",
                border: "1px solid rgba(245,166,35,0.3)",
                borderRadius: 10, padding: "6px 12px",
                color: "var(--gold)", fontSize: 12,
                fontWeight: 600, cursor: "pointer",
              }}
            >
              すべて既読
            </button>
          )}
          <Link href="/" style={{
            width: 36, height: 36, borderRadius: 99,
            background: "var(--bg-elev)", border: "1px solid var(--line)",
            display: "flex", alignItems: "center", justifyContent: "center",
            textDecoration: "none", color: "var(--cream)", fontSize: 16,
          }}>←</Link>
        </div>
      </div>

      {/* 通知一覧 */}
      <div style={{ padding: "0 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        {notifications.map(n => (
          <div key={n.id} style={{
            display: "flex", gap: 16, alignItems: "flex-start",
            background: n.read ? "var(--bg-elev)" : "var(--bg-soft)",
            border: `1px solid ${n.read ? "var(--line)" : "var(--line-2)"}`,
            borderRadius: 20, padding: "20px",
            transition: "all 0.3s ease",
          }}>
            {/* アイコン */}
            <div style={{
              width: 48, height: 48, borderRadius: 99, flexShrink: 0,
              background: n.type === "warn" ? "rgba(255,159,170,0.1)" : n.type === "ok" ? "rgba(74,200,148,0.1)" : "rgba(240,234,224,0.06)",
              border: `1px solid ${n.type === "warn" ? "rgba(255,159,170,0.3)" : n.type === "ok" ? "rgba(74,200,148,0.3)" : "var(--line)"}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22,
            }}>
              {n.type === "warn" ? "⚠️" : n.type === "ok" ? "✅" : "ℹ️"}
            </div>

            {/* テキスト */}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: n.read ? 400 : 600, lineHeight: 1.6, marginBottom: 6, color: "var(--cream)" }}>
                {n.message}
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: n.read ? 0 : 10 }}>{n.time}</div>
              {/* 既読ボタン */}
              {!n.read && (
                <button
                  onClick={() => handleRead(n.id)}
                  style={{
                    background: "rgba(245,166,35,0.08)",
                    border: "1px solid rgba(245,166,35,0.3)",
                    borderRadius: 8, padding: "4px 12px",
                    color: "var(--gold)", fontSize: 12,
                    fontWeight: 600, cursor: "pointer",
                  }}
                >
                  既読にする ✓
                </button>
              )}
            </div>

            {/* 未読バッジ */}
            {!n.read && (
              <div style={{ width: 10, height: 10, borderRadius: 99, background: "var(--gold)", marginTop: 4, flexShrink: 0 }} />
            )}
          </div>
        ))}

        {notifications.every(n => n.read) && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>すべて確認済みです</div>
          </div>
        )}
      </div>
    </main>
  );
}