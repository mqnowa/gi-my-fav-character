# 原神お気に入りキャラまとめ画像メーカー 設計図

## 1. 概要・コンセプト
原神のキャラクターを **元素ごと / 地域ごと / 武器ごと** のグループに分け、各グループでお気に入りキャラクターを選択して1枚のまとめ画像（PNG）として書き出せる静的 Web アプリケーション。

### 設計方針
- **完全サーバーレス / 静的ホスティング**: HTML / CSS / JavaScript のみで構成し、GitHub Pages・Cloudflare Pages・Vercel などにそのまま配置可能にする。
- **自前 DB・自前画像ゼロ**:
  - キャラクターのメタデータ（日本語名・元素・所属地域・武器種・内部アセット名）は `genshin-db-api` から実行時に取得する。
  - ガチャスプラッシュ画像やアイコン画像は `enka.network` の公開アセット URL を直接参照する。
- **ブラウザ完結の画像合成**: HTML5 Canvas 2D API を用いてクライアントサイドで画像を合成し、ダウンロードおよびクリップボードコピーを提供する。

---

## 2. システム構成・データフロー

```text
[ブラウザ (静的サイト)]
  ├── 1. キャラ一覧取得 ──> genshin-db-api (JSON)
  │        └─ localStorage に TTL 付きでキャッシュ（例: 24時間）
  ├── 2. 選択状態の保持 ──> URL ハッシュ / localStorage（サーバー保存なし）
  └── 3. 画像合成 (Canvas) ─> enka.network CDN (PNG, crossOrigin="anonymous")
           └─ 合成結果を PNG としてダウンロード / 共有
```

---

## 3. 外部リソース仕様とマッピング

### 3.1 キャラクターデータ取得 (`genshin-db-api`)
初回ロード時に全キャラクターの日本語データを一括取得し、クライアント側で正規化する。

```text
GET https://genshin-db-api.vercel.app/api/v5/characters
  ?query=names
  &matchCategories=true
  &verboseCategories=true
  &queryLanguages=Japanese
  &resultLanguage=Japanese
```

#### 抽出・正規化スキーマ（メモリ / `localStorage` 上）
```ts
type GroupMode = "element" | "region" | "weapon";

interface CharacterItem {
  id: string;              // filename_icon 末尾の内部名（例: "Hutao"）
  name: string;            // 日本語名（例: "胡桃"）
  rarity: number;          // 4 または 5
  element: string;         // 例: "炎", "水", "風", "雷", "草", "氷", "岩"
  region: string;          // 例: "モンド", "璃月", "稲妻", "スメール", "フォンテーヌ", "ナタ", "スネージナヤ", "その他"
  weapon: string;          // 例: "片手剣", "両手剣", "長柄武器", "法器", "弓"
  gachaImageUrl: string;   // enka.network ガチャスプラッシュ URL
  iconImageUrl: string;    // enka.network アイコン URL（フォールバック兼UI用）
}
```

### 3.2 画像 URL 生成 (`enka.network`)
`genshin-db-api` の `images.filename_icon`（例: `UI_AvatarIcon_Hutao`）から接頭辞 `UI_AvatarIcon_` を取り除いた文字列を `<InternalName>` として URL を組み立てる。

| 用途 | URL テンプレート |
| :--- | :--- |
| ガチャスプラッシュ（オリジナル） | `https://enka.network/ui/UI_Gacha_AvatarImg_<InternalName>.png` |
| キャラアイコン（選択UI・フォールバック） | `https://enka.network/ui/UI_AvatarIcon_<InternalName>.png` |

#### 例外・欠損対策
- **旅人（空・蛍）や一部例外キャラ**: `UI_Gacha_AvatarImg_<InternalName>.png` が 404 になった場合は、`iconImageUrl` に自動フォールバックして描画が止まらないようにする。
- **旅人の元素**: API 上で元素が固定または特殊表記になるケースがあるため、必要に応じて「その他 / 旅人」として扱うか、選択対象から除外できるトグルを用意する。
- **地域未設定・特殊所属**: `region` が空文字または未定義のキャラ（コラボキャラや一部旅人など）は `"その他"` グループに集約する。

---

## 4. グループ定義

ユーザーが切り替えタブで `element` / `region` / `weapon` のいずれかを選択すると、スロット一覧が動的に切り替わる。

| モード (`GroupMode`) | グループ項目（表示順） | 1グループあたりの選択枠 |
| :--- | :--- | :--- |
| **元素ごと (`element`)** | 炎 / 水 / 風 / 雷 / 草 / 氷 / 岩 | 1体（任意で2〜3体モード拡張可） |
| **地域ごと (`region`)** | モンド / 璃月 / 稲妻 / スメール / フォンテーヌ / ナタ / スネージナヤ / その他 | 1体 |
| **武器ごと (`weapon`)** | 片手剣 / 両手剣 / 長柄武器 / 法器 / 弓 | 1体 |

※ `genshin-db-api` のレスポンスに新しい地域名が含まれていた場合は、定義済みリストの末尾（`"その他"` の直前）に自動追加する。

---

## 5. 画面構成・UI フロー

1. **ヘッダー**
   - サイトタイトル
   - グループ切り替えタブ（`元素ごと` / `地域ごと` / `武器ごと`）
   - データ再取得ボタン（`localStorage` キャッシュの強制更新用）
2. **グループスロット一覧（メインエリア）**
   - 各グループをカード形式で表示（例: 元素モードなら7枚のカード）。
   - 未選択時は「キャラを選択」プレースホルダーを表示。
   - 選択済み時はキャラ画像・キャラ名・レアリティ枠を表示。
3. **キャラクター選択モーダル / ドロワー**
   - 選択中グループに属するキャラクターのみを絞り込み表示（UI 表示は軽量な `iconImageUrl` を使用）。
   - 名前検索・レアリティ絞り込み（★5 / ★4）・選択解除ボタンを配置。
4. **プレビュー & 書き出しパネル**
   - テーマ切り替え（ダーク / ライト / 元素カラー調）
   - タイトル編集（例: 「私のお気に入り原神キャラ - 元素別」）
   - 画像内の表示切り替え（キャラ名ラベル、グループラベル、透かしクレジット）
   - アクションボタン: `PNG をダウンロード` / `画像をコピー` / `選択状態を URL で共有`

---

## 6. まとめ画像生成（Canvas 2D）設計

### 6.1 出力レイアウト仕様
- **基準解像度**: 横幅 `1920px` 固定、高さはグループ数と列数から自動算出（SNS 投稿で見やすい `16:9` 〜 `16:10` 付近を目安）。
  - 元素ごと（7枠）: 上段4枠 + 下段3枠（中央寄せ）
  - 地域ごと（7〜8枠）: 4列 × 2行
  - 武器ごと（5枠）: 5列 × 1行（または上段3枠 + 下段2枠）
- **カード内レイヤー構成（下から上）**:
  1. 角丸クリッピングパス + 背景グラデーション（元素色またはテーマ色）
  2. ガチャスプラッシュ画像（オリジナル PNG をアスペクト比維持で拡大・顔付近が収まるよう上寄りクロップ）
  3. 下部暗転グラデーション（文字の可読性確保）
  4. グループ名バッジ（左上）
  5. キャラクター名テキスト（下部中央）
  6. カード外枠線

### 6.2 CORS（Canvas 汚染）対策
外部ドメイン（`enka.network`）の画像を Canvas に描画したあと `toBlob()` / `toDataURL()` を呼ぶため、画像読み込み時に必ず `img.crossOrigin = "anonymous"` を指定する。

```js
function loadCorsImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${url}`));
    img.src = url;
  });
}
```

- ブラウザキャッシュに CORS ヘッダーなしのレスポンスが残っているケースを避けるため、UI 側で同じ URL を読む場合も `<img crossorigin="anonymous">` を統一する。
- 万一 CORS エラーで `toBlob()` が失敗した場合は、対象スロットをフォールバック画像に切り替えるか、エラー案内を表示する。

---

## 7. 状態保存・共有（DB レス）

- **`localStorage` キー設計**:
  - `genshin_fav_chars_cache_v1`: `{ fetchedAt: number, items: CharacterItem[] }`（TTL: 24時間）
  - `genshin_fav_selection_v1`: `{ element: Record<string, string>, region: Record<string, string>, weapon: Record<string, string> }`
- **URL ハッシュ共有**:
  - 例: `#mode=element&sel=炎:Hutao,水:Furina,風:Kazuha`
  - 選択内容は内部 ID（短い英数字）のみをエンコードするため、サーバー不要で URL だけで同じ構成を復元できる。

---

## 8. 推奨ディレクトリ構成（静的サイト）

```text
/
├── index.html          # 画面構造・モーダル・Canvas 要素
├── styles.css          # レスポンシブレイアウト・テーマ変数
└── src/
    ├── main.js         # 初期化・イベント結線
    ├── api.js          # genshin-db-api 取得・正規化・キャッシュ管理
    ├── groups.js       # 元素 / 地域 / 武器の定義とグルーピング処理
    ├── state.js        # 選択状態の永続化（localStorage / URLハッシュ）
    └── renderer.js     # Canvas 2D によるまとめ画像レイアウト・PNG書き出し
```

---

## 9. 運用上の注意点・クレジット表記
- 新バージョン実装直後は `genshin-db-api` のデータ反映に数日のタイムラグが生じる場合があるため、キャッシュ手動更新ボタンを用意する。
- 生成画像のフッター隅に控えめなクレジット（例: `Data: genshin-db-api / Assets: Enka.Network`）と、ゲーム画像の権利帰属（HoYoverse / COGNOSPHERE）に関する注記をサイト下部に記載する。