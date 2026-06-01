# 🍾 Keping! — 技術スタック

> バーとお客さんをつなぐボトルキープ管理アプリ

## 全体像（1行サマリー）

> **Rust(axum) + SQLite のバックエンドに WebAuthn / マジックリンク認証と Claude Vision を載せ、Next.js 16 PWA フロントから操作。位置情報で近隣店舗検索、写真AI解析でボトル承認を自動化。Fly.io 東京リージョンにフルコンテナデプロイ。**

---

## バックエンド (`bottlekanriapp`)

| 領域 | 技術 |
|---|---|
| 言語 | **Rust** (edition 2021) |
| Web フレームワーク | **axum 0.8** (Tokio 非同期ランタイム) |
| DB アクセス | **sqlx 0.8**（SQLite, chrono 連携） |
| データベース | **SQLite**（本番は Fly.io の永続ボリュームにマウント） |
| ミドルウェア | tower-http (CORS, トレーシング) |

### 認証・セキュリティ
| 用途 | 技術 |
|---|---|
| パスキー認証 | **WebAuthn**（`webauthn-rs 0.5`）— 顧客・スタッフ両方に対応 |
| パスワード | **bcrypt** ハッシュ化（店舗 PIN） |
| マジックリンク | **Resend API** によるメール送信（パスワードレスログイン） |
| セッション | UUID v4 トークン + 有効期限管理 |

### AI 統合（目玉）
| 機能 | 技術 |
|---|---|
| **ボトル写真の自動解析** | **Claude Haiku 4.5**（Anthropic API, Vision）— スタッフが撮った写真から銘柄・残量を解析し承認フローを補助 |

### その他の機能・工夫
- **位置情報検索** — Haversine 公式による近隣店舗検索（SQL バウンディングボックスで事前絞り込み）
- **起動時自動マイグレーション** — `pragma_table_info` でカラム存在チェックし、無ければ `ALTER TABLE`（スキーマ進化に対応）
- **メール紐付けの自動化** — ゲスト登録ボトルを、後からログインした顧客アカウントに email で自動マッチング
- **軽量設計** — 256MB / 1 vCPU で動作、`min_machines_running = 0` でアイドル時はゼロスケール
- **API 仕様** — OpenAPI（`openapi.yaml`）で文書化

---

## フロントエンド (`bottlekeep-pwa`)

### コア
| 領域 | 技術 |
|---|---|
| フレームワーク | **Next.js 16**（App Router, `output: standalone`） |
| UI ライブラリ | **React 19** |
| 言語 | **TypeScript 5** |
| スタイリング | **Tailwind CSS v4**（PostCSS） |
| Lint | ESLint 9 (eslint-config-next) |

### PWA（モバイルアプリ化）
| 領域 | 技術 |
|---|---|
| PWA 化 | **next-pwa**（Service Worker / オフライン対応） |
| インストール | Web App Manifest（`standalone` 表示, アイコン 192/512, マスカブル） |
| アプリ名 | **「Keping!」** |

### ブラウザネイティブ API 活用
| 機能 | 使用 API |
|---|---|
| パスキー認証 | **WebAuthn**（`navigator.credentials`） |
| 店舗の位置登録・近隣検索 | **Geolocation API** |
| ボトル写真撮影 | **MediaDevices / カメラ** |

### 画面構成（App Router）
- `/` — お客さん向けトップ（1タップ申請）
- `/auth`, `/auth/verify` — 顧客認証（パスキー / マジックリンク）
- `/admin`, `/admin/dashboard`, `/admin/settings`, `/admin/verify` — スタッフ管理画面
- `/notification` — 通知

---

## インフラ・デプロイ

| 領域 | 技術 |
|---|---|
| コンテナ | **Docker**（バックは rust → debian-slim のマルチステージビルド、フロントは Next.js standalone） |
| デプロイ | **Fly.io**（東京リージョン `nrt`, オートスケール） |
| バックエンド app | `nfcbottlekanriapp` |
| フロントエンド app | `bottlekeep-pwa` |
