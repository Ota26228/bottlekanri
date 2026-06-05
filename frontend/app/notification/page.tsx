"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { getMyBottles } from "@/lib/api";
import { getCustomerToken } from "@/lib/auth";

type NotifType = "urgent" | "warn" | "info" | "ok" | "pending";

type Notification = {
  id: string;
  type: NotifType;
  message: string;
  time: string;
  read: boolean;
};

function daysUntil(isoDate: string): number {
  return Math.floor((new Date(isoDate).getTime() - Date.now()) / 86400000);
}

function daysSince(isoDate: string): number {
  return Math.floor((Date.now() - new Date(isoDate).getTime()) / 86400000);
}

function relativeTime(isoDate: string): string {
  const d = daysSince(isoDate);
  if (d === 0) return "今日";
  if (d === 1) return "1日前";
  if (d < 7) return `${d}日前`;
  const date = new Date(isoDate);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

const READ_KEY = "notif_read_ids";

function getReadIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]")); }
  catch { return new Set(); }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
}

export default function NotificationPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getCustomerToken();
    if (!token) { setLoading(false); return; }

    getMyBottles(token).then(bottles => {
      const readIds = getReadIds();
      const notifs: Notification[] = [];

      for (const b of bottles) {
        const drinkLabel = b.drink_name ?? "ボトル";
        const shop = b.shop_name;

        if (b.status === "pending") {
          notifs.push({
            id: `pending-${b.id}`,
            type: "pending",
            message: `${shop} でのボトルキープを申請中です`,
            time: b.kept_at ? relativeTime(b.kept_at) : "—",
            read: readIds.has(`pending-${b.id}`),
          });
          continue;
        }

        if (b.expires_at) {
          const days = daysUntil(b.expires_at);
          if (days < 0) {
            notifs.push({
              id: `expired-${b.id}`,
              type: "urgent",
              message: `${shop}「${drinkLabel}」の期限が切れています`,
              time: relativeTime(b.expires_at),
              read: readIds.has(`expired-${b.id}`),
            });
          } else if (days <= 7) {
            notifs.push({
              id: `warn7-${b.id}`,
              type: "urgent",
              message: `${shop}「${drinkLabel}」の期限まであと${days}日です`,
              time: relativeTime(b.expires_at),
              read: readIds.has(`warn7-${b.id}`),
            });
          } else if (days <= 30) {
            notifs.push({
              id: `warn30-${b.id}`,
              type: "warn",
              message: `${shop}「${drinkLabel}」の期限まであと${days}日です`,
              time: relativeTime(b.expires_at),
              read: readIds.has(`warn30-${b.id}`),
            });
          }
        }

        if (b.kept_at && daysSince(b.kept_at) <= 7) {
          notifs.push({
            id: `new-${b.id}`,
            type: "ok",
            message: `${shop}「${drinkLabel}」のボトルキープが完了しました`,
            time: relativeTime(b.kept_at),
            read: readIds.has(`new-${b.id}`),
          });
        }

        if (b.last_extended_at && daysSince(b.last_extended_at) <= 7) {
          notifs.push({
            id: `extended-${b.id}`,
            type: "info",
            message: `${shop}「${drinkLabel}」の期限が更新されました`,
            time: relativeTime(b.last_extended_at),
            read: readIds.has(`extended-${b.id}`),
          });
        }
      }

      notifs.sort((a, b) => {
        const order: Record<NotifType, number> = { urgent: 0, pending: 1, warn: 2, ok: 3, info: 4 };
        return order[a.type] - order[b.type];
      });

      setNotifications(notifs);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const markRead = (id: string) => {
    const ids = getReadIds();
    ids.add(id);
    saveReadIds(ids);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllRead = () => {
    const ids = getReadIds();
    notifications.forEach(n => ids.add(n.id));
    saveReadIds(ids);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const unread = notifications.filter(n => !n.read).length;

  const iconMap: Record<NotifType, string> = {
    urgent: "🔴", warn: "⚠️", info: "ℹ️", ok: "✅", pending: "⏳",
  };

  const colorMap: Record<NotifType, string> = {
    urgent: "rgba(255,159,170,0.1)",
    warn: "rgba(255,200,100,0.1)",
    info: "rgba(240,234,224,0.06)",
    ok: "rgba(74,200,148,0.1)",
    pending: "rgba(126,184,247,0.1)",
  };

  const borderMap: Record<NotifType, string> = {
    urgent: "rgba(255,159,170,0.3)",
    warn: "rgba(255,200,100,0.3)",
    info: "var(--line)",
    ok: "rgba(74,200,148,0.3)",
    pending: "rgba(126,184,247,0.3)",
  };

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: 40 }}>
      <div style={{ padding: "60px 24px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 className="serif" style={{ fontSize: 28 }}>通知</h1>
          {unread > 0 && (
            <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>未読 {unread} 件</p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {unread > 0 && (
            <button onClick={markAllRead} style={{ background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", borderRadius: 10, padding: "6px 12px", color: "var(--gold)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              すべて既読
            </button>
          )}
          <Link href="/" style={{ width: 36, height: 36, borderRadius: 99, background: "var(--bg-elev)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "var(--cream)", fontSize: 16 }}>←</Link>
        </div>
      </div>

      <div style={{ padding: "0 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>読み込み中…</div>
        ) : notifications.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>通知はありません</div>
          </div>
        ) : (
          notifications.map(n => (
            <div key={n.id} style={{ display: "flex", gap: 16, alignItems: "flex-start", background: n.read ? "var(--bg-elev)" : "var(--bg-soft)", border: `1px solid ${n.read ? "var(--line)" : "var(--line-2)"}`, borderRadius: 20, padding: 20, transition: "all 0.3s ease" }}>
              <div style={{ width: 48, height: 48, borderRadius: 99, flexShrink: 0, background: colorMap[n.type], border: `1px solid ${borderMap[n.type]}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>
                {iconMap[n.type]}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: n.read ? 400 : 600, lineHeight: 1.6, marginBottom: 6, color: "var(--cream)" }}>
                  {n.message}
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: n.read ? 0 : 10 }}>{n.time}</div>
                {!n.read && (
                  <button onClick={() => markRead(n.id)} style={{ background: "rgba(245,166,35,0.08)", border: "1px solid rgba(245,166,35,0.3)", borderRadius: 8, padding: "4px 12px", color: "var(--gold)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                    既読にする ✓
                  </button>
                )}
              </div>
              {!n.read && (
                <div style={{ width: 10, height: 10, borderRadius: 99, background: "var(--gold)", marginTop: 4, flexShrink: 0 }} />
              )}
            </div>
          ))
        )}
      </div>
    </main>
  );
}
