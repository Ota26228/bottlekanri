# 🍾 Keping!

> バーとお客さんをつなぐ **ボトルキープ管理アプリ**

Rust(axum) + SQLite のバックエンドに WebAuthn / マジックリンク認証と Claude Vision を載せ、
Next.js PWA フロントから操作。位置情報で近隣店舗を検索し、写真のAI解析でボトル承認を自動化。
Fly.io 東京リージョンにフルコンテナでデプロイしています。

## 構成（モノレポ）

```
.
├── backend/    Rust + axum + SQLite の API サーバー
└── frontend/   Next.js + React + TypeScript の PWA
```

| | 技術 | デプロイ |
|---|---|---|
| **backend/** | Rust / axum 0.8 / sqlx / SQLite / WebAuthn / Claude Vision | Fly.io (Docker) |
| **frontend/** | Next.js / React 19 / TypeScript / Tailwind CSS / PWA | Fly.io (Docker) |

## ローカル起動

### backend

```bash
cd backend
cp .env.example .env   # 各種APIキー等を設定
cargo run
```

### frontend

```bash
cd frontend
npm install
npm run dev            # http://localhost:3000
```

## ドキュメント

- [backend/API.md](./backend/API.md) — API 概要
- [backend/openapi.yaml](./backend/openapi.yaml) — OpenAPI 定義
- [backend/schema.sql](./backend/schema.sql) — DB スキーマ

## ライセンス

[The Unlicense](./LICENSE)
