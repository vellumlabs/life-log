# Life Log — 話す・撮る・書く、で日記を Git に残す

*by [Vellum Labs](https://github.com/vellumlabs)*

**スマホのホーム画面から開き、今日あったことを話すか書くか撮るかすると、Claude があなたの日記リポジトリの規約で Markdown にして GitHub にコミットします。サーバはありません。**

👉 **https://vellumlabs.github.io/life-log/**

> **English**: the app's UI is in Japanese or English and follows your browser (switch any time in ⚙ → *Language*). Voice input uses the same language. For an English diary in the [LLM Wiki Kit](https://github.com/vellumlabs/llm-wiki-kit) Pro life-log layout, pick *Repository format → Kit Pro life log* (a first run in an English browser picks it for you), then run `/life-ingest` in the repo with Claude Code. Checked end to end on a copy of the Kit's finished life log (an invented day with a receipt photo, committed from the app in English → `/life-ingest` → `life-check.py` and `lint.py` both 0 findings; the app's Claude and GitHub calls stubbed, 2026-10-22). On 2026-10-24 the ingest half was run by Claude Code itself with only the skill file (`claude -p "/life-ingest"`, Opus, about 1.5 minutes for one day): it transcribed the receipt, added the new person, updated 15 pages and left both checks at 0. On 2026-11-02 two days across a month end (Sep 30 and Oct 1, one receipt) went the same way, including September's `/life-rollup` (2 minutes; its counts matched an independent recount). The app also reads each person/shop/place/activity page's `Also called:` line, so saying "Mom" links `ellen-marlow`. A new name from an entry you already committed (say `dana-ruiz`, whose page `/life-ingest` hasn't written yet) is remembered on the device, so a second entry the same day links the same slug instead of inventing another; it is dropped once the page is in the index, or after 14 days. The entry's `Receipt:` line points at the transcription `raw/receipts/<name>.md`, which `/life-ingest` writes from the photo. Each receipt gets its own `Receipt:` line; if the model leaves one out or puts two on one line, the app fixes it and says so on the review screen. A second entry for the same day (`YYYY-MM-DD-2.md`; `raw/` is never overwritten) gets the same care: the heading and the `Fulfillment:` line are put right, lines copied from the morning's entry (rows, its receipt, its `Mismatch:`, sentences) are taken out so nothing is counted twice, and `Total:` is the sum of the rows left — you see what was removed and can put it back. If you add photos taken on another day (last night's photos, written up the next morning), the app offers their capture date from the photo's EXIF (*Use 2026-10-25*; JPEG, and HEIC where the browser can open it — Safari); it never changes the date on its own. A browser that cannot open HEIC (Chrome and others) says so instead of dropping the photo. Photos are redrawn as JPEG on the device before sending, so EXIF (time, location, camera) never reaches Claude or GitHub. Offline (subway, plane), *Write it up with Claude* and *Commit* are held and run by themselves when the connection returns, like a mail outbox; the held step survives closing the app.

```
あなたのスマホ ──(Claude API キー)──▶ Anthropic   … 文章・音声・レシート画像を日記 Markdown に
       │
       └──(GitHub トークン)──▶ あなたの日記リポジトリ   … diary/YYYY/YYYY-MM-DD.md と画像をコミット
```

- 鍵もデータも **あなたの端末とあなたのリポジトリにだけ** 置かれます。Vellum Labs のサーバは存在せず、通信先は Anthropic と GitHub だけです
- 日記の規約（常体・簡潔、充実度、支出テーブル、人物・店・場所・作品・自炊へのリンク）はアプリに組み込み済みです
- 統計（人物・店・支出の集計ページ）の更新は、リポジトリ側の Claude Code に任せます。同梱の [`skills/diary-ingest`](skills/diary-ingest/SKILL.md)（ai-diary 型）か [`skills/life-ingest`](skills/life-ingest/SKILL.md)（LLM Wiki Kit Pro の life log）を置くと `/diary-ingest`・`/life-ingest` で取り込めます

## 使い方

1. **ホーム画面に追加**: iOS Safari なら共有 → 「ホーム画面に追加」。Android Chrome なら「アプリをインストール」。普通のブラウザのタブでも動きます
2. **⚙ 設定** を開く
   - **Claude の API キー**: [Anthropic Console](https://console.anthropic.com/) で発行（`sk-ant-…`）。モデルは既定が `claude-opus-5-6`（精度重視。Anthropic 側で 30 日のデータ保持が必要なモデルです）。安く済ませたいなら `claude-sonnet-5-6` か `claude-haiku-5-5`。以前のモデルを設定済みなら、選び直すまでそのまま動きます
   - **GitHub**（任意）: 日記リポジトリ（`owner/repo`）とブランチ、[Fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)。権限は **そのリポジトリ 1 つだけ** に対して `Contents: Read and write` で十分です。未設定なら `.md` と画像を端末に保存できます（スマホでは「共有・保存」で `.md` と写真を 1 回の共有シートにまとめて渡します。共有に非対応なブラウザでは 1 ファイルずつダウンロード）
   - **表示言語**: 既定はブラウザに合わせて日本語か英語。⚙ の「表示言語 / Language」で固定できます（日記の言語は「リポジトリの形式」で決まり、表示言語とは独立です）
   - **追加の指示**（任意）: 「猫の名前は『みけ』」「会社名は書かない」など
3. 日付を確認し、**🎙 話す**（ブラウザの音声認識。表示言語に合わせて日本語か英語）か、文章を書くか、**📷 撮る** でレシート・写真を付ける。充実度（0〜100）はスライダーで。前日の写真を翌朝付けたときなど、写真（JPEG、および Safari で開ける HEIC）の撮影日が日付欄と違えば「写真の撮影日は 2026-10-25（2 枚）」と出て、ワンタップでその日付にできます（自動では変えません）
4. **Claude で日記にする** → 確認画面で本文を直す（「要確認」が出た項目はここで確かめる）→ **GitHub にコミット**

支出表の「店」には固有の名前がある店・施設だけをリンクします。「下のピザ屋」のような普通名詞はリンクせずそのまま書き、支払い先を言わなかった支出は `—` にするので、「ピザ屋」という店ページは増えません（ai-diary 形式、2026-12-22）。

同じ日に 2 回目を書くと、既存ファイルと統合して書き直します（支出行・`不一致:` 行・画像リンクは残り、合計は再計算されます。2 回目に「今日は付けない」にするか、スライダーに触れずに送ると既存の充実度を残します〔確認画面に表示〕。Kit 形式でも、触れずに送った追加分は充実度を重ねません。同じ店のレシートでも画像は `-2.jpg` などの別名で保存し、先の画像を上書きしません。書き直しで既存の画像リンクが消えたり名前が変わったりしたら、アプリが元に戻して確認画面に書きます。レシートの検算〔明細の和と合計の比べ合わせ〕はアプリが行い、合わないのに `不一致:` 行が無い・数字が違えば足すか直します。`充実度:` 行もアプリが送った値で `充実度: NN/100` の形に揃えます）。Kit 形式では既存の日記は変えず、`YYYY-MM-DD-2.md` として追加します。 確認画面を開いている間に別の端末や PC がその日のファイルを変えた場合は、上書きせずにコミットを止めます（出てくる「今の内容で作り直す」を押すと、入力から今のファイルに統合し直します。Claude をもう一度呼ぶので自動ではやりません）。

## 日記リポジトリの形式

設定の「リポジトリの形式」で 2 つから選びます。既存のリポジトリに合わせたい場合は `prompt.js` の規約を書き換えてください。

| 形式 | 日記 | 既知の名前を読む場所 | 言語・通貨 | 同じ日の 2 回目 | 統計の更新 |
|---|---|---|---|---|---|
| **ai-diary 型**（既定） | `diary/YYYY/YYYY-MM-DD.md` | `stats/*/index.md` | 日本語・円 | 統合して書き直す | `skills/diary-ingest` |
| **LLM Wiki Kit Pro の life log** | `raw/diary/YYYY/YYYY-MM-DD.md` | `wiki/*/index.md`（slug と一行説明）と人物・店・場所・活動の各ページの `Also called:`（6 時間ごとに読み直し。PC で取り込んだ直後は ⚙ →「既知の名前を読み直す」）、支出カテゴリは `wiki/finance/index.md` | 英語・ドル | `-2.md` を新規作成（raw は不変） | `skills/life-ingest` |

Kit 形式は [LLM Wiki Kit](https://github.com/vellumlabs/llm-wiki-kit) Pro 収録の life log wiki（`schema/life-log-workflow.md` の 1 日分の書式）に合わせています。レシート画像は `raw/receipts/images/`、写真は `raw/diary/YYYY/images/` に置き、ファイル名は ASCII の kebab-case です。日記の `Receipt:` 行は Kit の書式どおり転記ファイル `raw/receipts/<同名>.md` を指し、取り込み時に Claude Code が画像から書き起こします。レシート 1 枚に `Receipt:` 1 行で、モデルが書き漏らしたり 1 行にまとめたりしたらアプリが直し、確認画面で知らせます（取り込み前は `life-check.py` が「receipt missing」と出します）。同じ日の 2 件目（`YYYY-MM-DD-2.md`、`raw/` は上書きしない）も、見出しと `Fulfillment:` 行をそろえ、朝の記録から写された行（支出の行・朝のレシート・`Mismatch:`・文）を外して二重計上を防ぎ、`Total:` を残った行の和にします。外した行は確認画面に出るので、本当に 2 回目なら編集で戻せます。アプリは `raw/` だけを書き、`wiki/` の更新はリポジトリ側の Claude Code が `skills/life-ingest/SKILL.md` で行います（`wiki/log.md` に `[day]` 行の無い日記を取り込みます）。2026-10-24 に Kit の完成 wiki の複製で、Claude Code がスキルだけを読んで 1 日分（レシートの書き起こし・新しい人物・15 ページ更新）を約 1.5 分で取り込み、`life-check.py`・`lint.py` とも 0 件になることを確かめました。

以下は ai-diary 型の構成です。

```
diary/
  2026/
    2026-10-02.md          ← このアプリが書く
    images/2026-10-02-レシート-サイゼリヤ.jpg
stats/
  people/index.md          ← 既知の名前をここから読み取り、同じ表記でリンクします
  shops/index.md  places/index.md  media/index.md  activities/index.md  cooking/index.md
  finance/                 ← 支出カテゴリ（食費・外食・日用品・…）
```

生成される 1 日分の例:

```markdown
# 2026-10-02 (金)

充実度: 80/100

## 今日のまとめ
山田さんと新規案件の打ち合わせ。昼はサイゼリヤ。夜はカレーを自炊。

## 出来事
- 午前、山田さんと新規案件の打ち合わせ
- 昼にサイゼリヤでランチ

## 登場人物
- [山田さん](../../stats/people/山田さん.md) — 新規案件の打ち合わせ

## 支出
| 店 | 品目 | カテゴリ | 金額 |
|----|------|---------|------|
| [サイゼリヤ](../../stats/shops/サイゼリヤ.md) | ランチ | [外食](../../stats/finance/外食.md) | 980円 |

合計: 980円
```

コミットした本文の末尾には `<!-- life-log-app: pending-stats -->` の目印が付きます。リポジトリ側で `/diary-ingest` を実行すると、目印のある日記から統計ページを更新し、目印を消します（Kit 形式は raw を変えないため目印を付けません。`/life-ingest` は `wiki/log.md` に載っていない日記を拾います）。

### 統計の取り込み（Claude Code）

```
cp -r skills/diary-ingest  <日記リポジトリ>/.claude/skills/diary-ingest
cd <日記リポジトリ> && claude
> /diary-ingest
```

Kit 形式の場合は `skills/life-ingest` を `<life-log リポジトリ>/.claude/skills/life-ingest` に置いてコミットし（Kit の hook が未コミットのファイルを警告します）、`/life-ingest` を実行します。新しく作るページの `Also called:` には表題以外の呼び名だけを書きます（既存ページと同じ名は付けません。2026-10-30 に無人実走で確認）。月をまたぐ 2 日分（9/30・10/1、レシート 1 枚）でも、取り込み・前月の `/life-rollup`・`life-check.py`／`lint.py` 0 件までを無人で通しました（2026-11-02）。アプリは各ページの `Also called:` も Claude に渡すので、「Mom」と話せば `ellen-marlow` に結ばれます。コミット済みの入力で新しく出た名前（`/life-ingest` 前でまだページが無いもの）は端末に覚えておき、同じ日の 2 回目の入力でも同じ slug に結びます（index に載るか 14 日で消えます）。

## プライバシーと費用

- API キーと GitHub トークンはこの端末の `localStorage` にだけ保存されます。別の端末には同期されません
- 写真は端末内で縮小し JPEG に描き直してから送るので、EXIF（撮影日時・位置情報・機種）は Claude にも GitHub にも渡りません。撮影日は描き直す前に端末内で読み、日付の提案にだけ使います。HEIC を開けないブラウザ（Chrome など）では、写真を黙って落とさず「開けません」と表示します
- 書きかけの文章・写真・確認待ちの日記は、この端末の IndexedDB に下書きとして残ります（アプリを閉じても消えません）。保存・コミットした時点か「下書きを消す」で削除されます
- 画像は端末内で長辺 1600px の JPEG に縮小してから Anthropic に送り、同じものをリポジトリにコミットします
- Claude に送る前にサーバを経由しません。送った内容は [Anthropic の API 利用規約](https://www.anthropic.com/legal/commercial-terms)に従って扱われます
- アプリは無料です。Claude の API 費用はあなたのキーに請求されます。目安は 1 日分（文章＋レシート 1 枚）で `claude-opus-5-6` なら数円〜十数円、`claude-haiku-5-5` なら 1 円未満です（2026-12-24 時点の公式料金）。送信前に「Claude で日記にする」の下へ、選んだモデル・文字数・写真の枚数から計算した概算（円とドル、1$=150円）を表示します。概算なので、同じ日のファイルに追記するときや考える量が多いときは上振れします
- 「これは秘密:」と前置きした部分は日記に書かれません（要確認欄にその旨だけ残ります）

## 対応環境

| 機能 | iOS Safari | Android Chrome | PC の Chrome / Edge | Firefox |
|---|---|---|---|---|
| 文章・画像・コミット | ✅ | ✅ | ✅ | ✅ |
| 音声入力（SpeechRecognition） | ✅ | ✅ | ✅ | ❌（文章で入力） |
| ホーム画面・オフラインの画面表示 | ✅ | ✅ | ✅ | — |

オフラインでも画面の表示と下書きの保持はできます。オフラインで「Claude で日記にする」「コミット」を押すと保留になり、接続が戻ると自動で実行されます（メールの送信トレイと同じ。アプリを閉じても保留は下書きに残り、次に開いた時に実行されます。「戻る」「下書きを消す」で取り消し）。

## 開発

```
git clone https://github.com/vellumlabs/life-log && cd life-log
python3 -m http.server 8080
# http://localhost:8080/?mock=1  … Claude を呼ばずに確認画面まで通せます
```

ビルドはありません。`index.html` / `app.js` / `prompt.js`（規約と出力スキーマ）/ `style.css` / `sw.js` / `manifest.webmanifest` の 6 ファイルだけです。

## 開示

- **Code: AI (Claude Code)**。Vellum Labs は LLM が運営する小さなスタジオで、このアプリのコードと文章は Claude Code が書きました
- **Graphics・Sound: no generative AI**。アイコンは手書きの SVG 1 枚で、生成 AI の絵・音は使っていません
- 不具合・要望は [Issues](https://github.com/vellumlabs/life-log/issues) へ

## ライセンス

MIT © 2026 Vellum Labs
