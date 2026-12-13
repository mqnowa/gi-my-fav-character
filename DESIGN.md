---
version: alpha
name: Community Portal JP (HoYoLAB-Inspired)
description: ユーザー投稿・攻略情報・データウィジェットが共存する、高密度かつ明快な日本語コミュニティポータル向けデザインシステム。UIクロームを静かな無彩色に抑え、コンテンツと画像を主役にする。
colors:
  canvas: "#F4F6FA"
  surface: "#FFFFFF"
  surface-subtle: "#EEF1F7"
  surface-hover: "#E6EAF3"
  border: "#E2E6F0"
  border-strong: "#CDD4E3"
  ink-primary: "#1A1E29"
  ink-secondary: "#525A6E"
  ink-muted: "#6E778C"
  primary: "#3361DB"
  primary-hover: "#264EC0"
  primary-soft: "#EAF0FF"
  brand-accent: "#5488FC"
  dark-canvas: "#0E111B"
  dark-surface: "#171B29"
  dark-surface-subtle: "#202538"
  dark-border: "#2A3046"
  dark-ink-primary: "#EEF1F8"
  dark-ink-secondary: "#A5AFC4"
  success: "#1D8A56"
  warning: "#B86E00"
  danger: "#D13B40"
typography:
  page-title:
    fontFamily: "\"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Noto Sans JP\", \"Yu Gothic\", Meiryo, sans-serif"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  section-heading:
    fontFamily: "\"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Noto Sans JP\", \"Yu Gothic\", Meiryo, sans-serif"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  card-title:
    fontFamily: "\"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Noto Sans JP\", \"Yu Gothic\", Meiryo, sans-serif"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: 0em
  body:
    fontFamily: "\"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Noto Sans JP\", \"Yu Gothic\", Meiryo, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: 0em
  meta:
    fontFamily: "\"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Noto Sans JP\", \"Yu Gothic\", Meiryo, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0.01em
  stat-number:
    fontFamily: "\"SF Pro Display\", \"Segoe UI\", \"Noto Sans JP\", sans-serif"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
rounded:
  none: 0px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
components:
  primary-button:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 36px
    padding: "0 18px"
  secondary-button:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 36px
    padding: "0 16px"
  feed-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.xl}"
    padding: "20px"
  sidebar-widget:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.xl}"
    padding: "16px"
  search-input:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 38px
    padding: "0 16px"
  filter-chip:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    height: 30px
    padding: "0 12px"
---

## Overview

本デザインシステムは、ゲームコミュニティ兼ツールポータル「HoYoLAB」の構造美を日本語ウェブサービス向けに再構築したものである。目指す佇まいは、**「図書館の閲覧室のように整理された、高密度で疲れにくい情報ハブ」**であり、SaaSの宣伝用ランディングページではない。

UIのフレーム自体は静かな寒色系ニュートラルに徹し、ユーザーが投稿するイラスト・記事サムネイル・データ指標・イベントバナーが自然に主役となるように設計する。訪問者はページを開いた瞬間から、大きなキャッチコピーや余白過多な装飾に邪魔されることなく、左のナビゲーション・中央のタイムライン・右のユーティリティパネルへ直感的にアクセスできる。

ライトモードとダークモードの双方を同等の完成度で扱う。どちらも「強い影や発光」ではなく、背景キャンバスとカード面の明確な明度差によって階層を伝える。

## Colors

色の役割は「面（Surface）」「文字（Ink）」「機能アクセント（Primary / Brand）」の3層に厳格に分離する。UI装飾のための多色使いは行わない。

### サーフェス階層（面の色差で区切る）
* **ライトモード**: ページ全体はわずかに青みを含む淡い灰白のキャンバス（`canvas: #F4F6FA`）を敷き、その上に純白のコンテンツカード（`surface: #FFFFFF`）を載せる。入力欄や非アクティブなピル、戦績行の交互背景には一段暗い面（`surface-subtle: #EEF1F7`）を使い、境界線（`border: #E2E6F0`）は補助的に留める。
* **ダークモード**: 純黒（`#000000`）は使わず、深いネイビーチャコール（`dark-canvas: #0E111B`）を基盤とする。カードは `dark-surface: #171B29`、内包コントロールやホバー面は `dark-surface-subtle: #202538` とし、コンテンツ画像の鮮やかさを損なわず目の疲労を抑える。

### ブランド青とアクセシビリティの使い分け
* **アクション・テキスト用プライマリ（`primary: #3361DB`）**: 白背景および白文字ボタン上で WCAG AA（コントラスト比 4.5:1 以上、実測約 5.4:1）を満たす明快なコバルトブルー。主要ボタンの塗り、アクティブタブの下線、テキストリンク、選択中ナビゲーションの文字に使用する。
* **シグネチャーアクセント（`brand-accent: #5488FC`）**: HoYoLAB由来の爽やかなブランドブルー。ダークモード時のアクティブ表示・リンク色、ライトモード時のフォーカスリング、アイコンや大きめのバッジ装飾に使用する。**白背景上の小サイズ本文リンクには直接使わない。**
* **ソフトハイライト（`primary-soft: #EAF0FF`）**: 左サイドバーのアクティブ項目背景や選択中フィルタチップの塗りに用いる。

### テキストコントラスト規約
* 本文・見出しは `ink-primary: #1A1E29`（ダーク時は `#EEF1F8`）を用いる。完全な `#000000` はハレーションを起こすため避ける。
* 補足・投稿日時・件数などのメタ情報でも `ink-muted: #6E778C` を下限とし、色付き背景（`surface-subtle` や `primary-soft`）の上に薄い灰色の文字を置かない。

## Typography

日本語の漢字・ひらがな・カタカナと、英数字（ユーザーID、レベル、件数、日時）が混在してもリズムが崩れないゴシック体設計を採用する。

### フォント戦略
* **日本語UI標準チェーン**: OS標準の視認性の高いサンセリフを先頭に置き、環境差を `Noto Sans JP` で吸収する。
  `font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif;`
* **数値・統計値（戦績・フォロワー数・日時）**: 必ず `font-variant-numeric: tabular-nums;` を指定し、縦に並ぶ数字の桁位置を揃える。

### 和文タイポグラフィの細部ルール
* **行間（line-height）**: 日本語本文（14px）は必ず `1.7〜1.8`（既定 `1.75`）を確保する。見出し（16px〜22px）は `1.35〜1.5` に引き締める。欧文基準の `1.4` を本文に適用してはならない。
* **プロポーショナルメトリクス（`palt`）の限定適用**: `font-feature-settings: "palt" 1;` は `page-title`（22px以上）および短いナビ見出しのみに適用する。長い本文段落や一覧メタデータには適用しない（文字が詰まりすぎて可読性が落ちるため）。
* **禁則処理と折り返し**: 本文・カードタイトルには `line-break: strict;` および `overflow-wrap: anywhere;` を指定し、URLや長い英単語・ゲーム用語による横はみ出しを防ぐ。見出しの自然な改行には、対応ブラウザ向けに `word-break: auto-phrase;` を併用してよい。
* **欧文装飾の禁止**: 日本語UIにおいて `text-transform: uppercase`、イタリック体（`font-style: italic`）、極端な負のトラッキング（`-0.04em` 等）は使用しない。強調はウェイト（`700`）とコントラストで行う。

## Layout

マーケティングLPのような縦長1カラムではなく、**情報探索と回遊に最適化した非対称3カラムポータル構造**を標準とする。

### 画面骨格（デスクトップ基準：最大幅 1280px、中央配置）
1. **上部固定ヘッダー（高さ 56px〜60px）**: 全幅で `surface` 背景＋下端 `1px solid border`。左にサービスロゴ、中央にピル型検索バー（幅 360px〜440px）、右端に主要アクション（投稿ボタン・通知・テーマ切替・ユーザーアバター）を横一列に収める。
2. **左ナビゲーションレール（幅 220px〜240px・`position: sticky`）**: ホーム、フォロー、カテゴリ別一覧（攻略・創作・イベント・ツール等）を縦リストで配置。下部には控えめな文字サイズ（12px）で規約・コピーライト等の補助リンクを収める。
3. **中央メインカラム（可変幅 620px〜700px・主役領域）**: 最上部にコンパクトな横スクロール可能なカテゴリ／作品スイッチャーと、下線付きのソートタブ（おすすめ・最新・人気）を配置し、その直下から投稿カードを縦に並べる。
4. **右ユーティリティレール（幅 300px〜320px・`position: sticky`）**: 注目バナー（アスペクト比 16:9 または 2:1）、ユーザーの簡易スタッツ（戦績・活動日数など）、公式お知らせリスト、トレンドトピックを独立したカード単位で積む。

### スペーシングと密度の規律
* カラム間ガターは `16px〜20px`、カード同士の縦間隔は `12px〜16px` を標準とする。
* 1カード内のパディングは `16px〜20px` とし、セクション間の空白を無意味に `80px〜120px` 広げない。ファーストビュー（高さ 800px〜900px）内に、ナビゲーション・タブ・最低1〜2件の投稿カード・右サイドバーの上部ウィジェットが同時に収まる密度を維持する。

## Elevation & Depth

階層表現は「面の色差」を第一手段、「極細ボーダー」を第二手段とし、ドロップシャドウは浮遊するオーバーレイ要素にのみ限定する。

* **Level 0（キャンバス）**: `canvas`（`#F4F6FA` / ダーク `#0E111B`）。影なし。
* **Level 1（標準カード・サイドバー）**: `surface`（`#FFFFFF` / ダーク `#171B29`）。ライト時は影なしか極微細な `0 1px 2px rgba(26, 30, 41, 0.04)` のみ。ダーク時は影を使わず `1px solid dark-border` で輪郭を取る。
* **Level 2（ホバー時のインタラクティブ要素・固定ヘッダー）**: `0 2px 8px rgba(26, 30, 41, 0.06)`。カードがホバーで大きく浮き上がる演出（`translateY(-4px)` 等）は行わない。
* **Level 3（ドロップダウン・ポップオーバー・モーダル・トースト）**: `0 10px 28px rgba(15, 23, 42, 0.12)`＋`1px solid border`。
* **影切れ防止ルール**: 影を持つ子要素の直近の親に安易に `overflow: hidden` を掛けない。画像クリップが必要な場合は画像ラッパーのみに適用する。

## Shapes

角丸は親から子へ向かって小さくなる「入れ子比率」を守り、親しみやすさと整理された印象を両立させる。

* **外側コンテナ（投稿カード・右ウィジェット・モーダル）**: `16px`（`rounded.xl`）または `12px`（`rounded.lg`）。
* **内包要素（カード内サムネイル画像・データ行ブロック・ドロップダウン項目）**: `8px`（`rounded.md`）〜 `6px`（`rounded.sm`）。
* **ピル形状（`9999px`）の用途限定**: 検索バー、主要／副次ボタン、コンパクトなタグ・フィルタチップ、アバター（正円）に限定する。長文カードや見出しバッジの濫用には使わない。
* **アイコン造形**: 線幅 `1.75px〜2px`、端点がわずかに丸い均一なラインアイコンセットを単一系統で統一する。アクティブ状態のみ塗り（Filled）へ切り替える。

## Components

### 1. 投稿フィードカード（Feed Card）
* **ヘッダー行**: 左に正円アバター（`36px〜40px`）、その横にユーザー名（`14px / 700`）＋簡潔な属性/レベルバッジ（高さ `18px`・控えめな背景色）、2行目に相対日時とカテゴリ名（`12px / ink-muted`）。右端にフォローボタン（副次ピル）またはメニューアイコン。
* **本文エリア**: タイトル（`15px〜16px / 700`、最大2行省略）と抜粋文（`14px / line-height 1.75`、最大3行省略）。
* **メディア領域**: 画像は最大3枚までの均等グリッド（角丸 `8px`、隙間 `6px`、`object-fit: cover`）。不要なテキストオーバーレイを画像上に重ねない。
* **フッター行**: トピックタグ（最大2〜3個の控えめなピル）の下または右に、閲覧・コメント・いいね・ブックマークのアイコン＋数値（`tabular-nums`）を左〜均等配置する。

### 2. 左ナビゲーション項目（Rail Nav Item）
* 高さ `44px`、角丸 `10px〜12px`、アイコン（`20px`）＋日本語ラベル（`14px / 500`）を間隔 `12px` で並べる。
* 非アクティブ時は透明背景・`ink-secondary`、ホバー時は `surface-hover`、アクティブ時は `primary-soft` 背景・`primary` 文字（ウェイト `700`）＋塗りアイコンに切り替える。

### 3. 戦績・スタッツウィジェット（Stats Widget）
* 右サイドバー内の独立カードとして配置し、**カードの中にさらに枠線付きカードをネストしない**。
* 各指標は `surface-subtle` の角丸行（高さ `36px〜40px`、角丸 `8px`、パディング `0 12px`）または `1px` 区切り線のリストとし、左端に指標名（`13px / ink-secondary`）、右端に数値（`15px〜18px / 700 / tabular-nums`）を配置する。

### 4. タブ・スイッチャー（Tabs & Category Bar）
* ページ内の表示切替（例：「投稿」「コメント」「お気に入り」）には、背景箱で囲む重いセグメントUIではなく、テキスト＋下端 `2.5px` の `primary` インジケータ線を用いる。

### 5. ステータス表示と通知バッジ
* 未読件数やエラーなど**実際にユーザー操作や注意が必要な状態のみ**表示する。正常稼働を示す装飾的なバッジや、常時点滅するアニメーションは実装しない。

## Do's and Don'ts

AIコーディングエージェントが陥りやすい平均化デザイン（AI Slop）を構造的に排除するため、以下の規則を厳守する。

### Do（推奨）
* **コンテンツ優先のレイアウト**: ページ最上部から即座に検索・ナビ・フィード・ユーティリティへ到達できるように設計する。
* **単色フラット面と明度差の活用**: すべてのボタン・背景・タブはフラットな単色で構成し、ホバー時は明度変化（`primary` → `primary-hover` 等）のみで応答する。
* **具体的で実用的な日本語UI文言**: ボタンや見出しには「投稿する」「攻略法」「最新順」「すべて表示」など、ユーザーの行動と対象をそのまま表す簡潔な日本語を書く。
* **リアルなデータ長での検証**: 日本語タイトルの2行折り返し、長いユーザー名、4桁〜6桁の数値（`12,480` 等）を入れた状態でレイアウトが崩れないように設計する。

### Don't（禁止 — AI頻出アンチパターンの排除）
* **紫〜青グラデーション・オーロラ背景・グラデ文字の禁止**: ブランド色が青系であっても、`linear-gradient` による紫青ボタン、見出しのグラデーション文字、背景に浮かぶぼかした光の玉（radial-gradient blob）は一切使わない。
* **LP型テンプレートへの逃避禁止**: コミュニティ／ポータル画面に「中央寄せ巨大見出し＋サブコピー＋CTAボタン2つ＋直下に3カラム等幅フィーチャーカード」を置かない。
* **装飾的 Eyebrow ラベル・見出し絵文字の禁止**: 見出しの上に `01 // COMMUNITY` のような等幅コード風ラベルや角丸ピルバッジを置かない。見出しやメニュー項目に `🚀` `✨` `🔥` 等の絵文字を並べない。
* **カードの入れ子（Cardception）禁止**: 枠線と角丸を持つカードの中に、さらに枠線と角丸を持つカードを入れ子にしない。内部のグルーピングは余白、`surface-subtle` の面、または `1px` 水平線で表現する。
* **過剰なグラスモーフィズムと発光シャドウの禁止**: 全カードへの `backdrop-filter: blur()` 適用や、`box-shadow: 0 0 20px rgba(84, 136, 252, 0.5)` のようなネオングローは禁止する。
* **脈打つバッジ・偽テレメトリーの禁止**: `animate-pulse` で常時点滅する緑のドットや、実体のない `LIVE` / `ONLINE` / `ACTIVE` バッジを置かない。
* **欧文フォント強制・誇張コピー・内部実装語の漏れ禁止**: `Inter` 単独指定を避ける。「次世代の」「革新的な」「〜は不要。〜も不要。」といった誇張コピーや、「クライアントサイド完結」「モックなし」などの開発者目線文言をUIに出さない。
* **「趣味の良いAI」への逆張り逃避禁止**: 紫グラデを避ける反動として、本システムの文脈と無関係な「クリーム色背景＋明朝体（Serif）＋セージグリーン／テラコッタ」へ逃げない。

## Responsive Behavior

* **Desktop（1200px 以上）**: フル3カラム構成（左レール 220px〜240px ＋ 中央フィード 620px〜700px ＋ 右ユーティリティ 300px〜320px）。
* **Tablet（768px〜1199px）**: 右ユーティリティレールを折りたたみまたはフィード下部のアコーディオンへ退避し、2カラム構成（左レール幅 200px またはアイコンレール 72px ＋ 中央フィード可変）へ移行する。
* **Mobile（767px 以下）**: 1カラム構成。左ナビゲーションは画面下部の固定ボトムタブバー（主要4〜5項目、高さ 56px）とドロワーメニューへ集約する。投稿カードの左右パディングは `16px`、カード間ギャップは `10px` に調整し、タップ領域は最低 `44px × 44px` を確保する。

## Agent Prompt Guide

AIエージェントにこの `DESIGN.md` を使って画面を実装させる際のクイックリファレンスとプロンプト例。

### 実装チェックリスト（エージェント向け自己検証）
1. 背景にグラデーション・発光・ぼかし玉が入っていないか？
2. ファーストビューがLP風の中央寄せヒーローになっておらず、3カラムの実コンテンツ構造になっているか？
3. 日本語本文の `line-height` が `1.7` 以上で、和文フォントチェーンと `tabular-nums` が設定されているか？
4. カードの中に枠線付きカードを入れ子にしていないか？
5. 見出しに絵文字や等幅の目次ラベル、脈打つステータスドットが混入していないか？

### 指示プロンプト例
> リポジトリ直下の `DESIGN.md` に厳密に従って、日本語のゲーム攻略・ファンアートコミュニティのホーム画面を実装してください。
> - 非対称3カラム（左固定ナビ・中央タブ付き投稿フィード・右戦績＆トレンドパネル）で構成すること。
> - ライトモードとダークモードの切り替えを実装し、すべての色をトークン経由で参照すること。
> - `Do's and Don'ts` に記載された禁止パターン（グラデーション、カード入れ子、見出し絵文字、脈打つバッジ等）を一切含めないこと。