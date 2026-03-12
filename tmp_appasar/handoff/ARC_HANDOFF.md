# ARC / asu-radio-control Handoff

<!-- DESIGN_START -->

# Design Conditions (Fixed)

## 価格戦略（確定方針）
β30～60日（無料）後
10局限定（小規模コミュニティFM局）
東南アジア2局
アメリカ2局
インド2局
アフリカ1局
EU2局
南米1局
月額7000円（JPY）

トライアル30日無料
（トライアル終了前に契約可能）

2026.03.11更新
ARC価格フェーズ（価格MAXは300局到達時）

0–49      → ¥7,000
50–99     → ¥11,000
100–149   → ¥15,000
150–199   → ¥19,000
200–239   → ¥23,000
240–279   → ¥27,000
280–300   → ¥30,000

300局以降は最大価格 ¥30,000 を維持する
ARC全体の販売上限は999局
残り10局以下は通常Checkoutを止めて手動審査に切り替える
999到達で ARC IS CURRENTLY FULL

• 日本コミュニティFMが導入に迷わない価格帯
• 収益装置として妥当
• サポート負荷増を正当化

価格は導入局数連動（株価式）
• 導入増＝価格上昇
• 早期導入インセンティブ

UIフッター部に契約時価格と市場現在価格を表示。

今後、自身でＣＦアカウントを作り、自身でＵＲＬを作る場合は10％ＯＦＦ
（テクニカル向け・同時接続数爆増回避）

---

## 市場戦略
• 日本市場は後回し
• 基本英語版でリリース
• 多言語対応構造は持つ
• 日本語は後から追加
• 海外実績を積んで日本へ逆輸入

スピード市場：
• インド
• 東南アジア

---

## プロダクトの本質再定義
ARCは配信ソフトではない。
「スポンサー導線内蔵型 放送OS」
• スポンサー表示一体型listenページ
• 埋め込みコード提供
• 各局がスポンサー自由設計
• ARCは構造だけ提供

---

## トータルアクセス機能（実装予定）
目的：
営業材料

不要：
• 過去最大同時接続
• 正確なユニークデバイス

必要：
• Total Stream Starts

取得方法：
• Nginx access.log から /asuradio GET カウント

表示名称：
• Total Listening Sessions
• Monthly Access

---

## 後回し：サポートAI構想（リスナー数問題後に実装）
方針：
ネット必須
サブスク紐付け可

構造：
1. 接続フローを stepId 化
2. 各詰まりポイントをボタン化
3. diag.json 自動生成
4. プロトコル形式でAI回答

AIは自由会話にしない。
プロトコル固定。

---

## 後回し：サポートAIは課金核
Free：
• LANのみ
• AIなし

Pro：（基本）
• Tunnel公開
• サポートAI（月回数制限）

Business：
• AI無制限
• 優先サポート

---

## 言語設計
• 英語が基準言語
• UI文字はすべてキー化
• 今は日本語開発でOK
• 英語表示は最後で良い
• 直書きテキスト禁止

---

## ARCの立ち位置
• ノーIT世界公開
• スポンサー収益導線保証
• サポートAI内蔵
• 導入局数連動価格上昇

価格は機能で上げない。
実績で上げる。

✅ Trial 開始は first listener check トリガーで動作確認済み

userData: C:\Users\coppe\AppData\Roaming\asu-radio-control\config.json に
billing.trial.startedAt/endsAt が書き込まれる

main.js に ipcMain.handle("asu:trial-start-if-needed") 実装あり

❗残課題（本質）: 表示仕様の整理

TRIAL表示：トライアル期間中は UI最上部中央のみ（終了後は消える）
「TRIALはトップ中央のみ／フッターは価格のみ」へUIロジックを再編する。
フッター：契約時固定月額（JPY） + 市場現在価格 のみ（TRIAL/status 表示は置かない）

ARC プロダクト憲章（具体版・β前確定）
0. ARCの定義

ARCは配信ソフトではない。
ARCは小規模ラジオ局のための公開インフラである。

目的は「配信できること」ではない。
目的は「局が安心して放送を続けられること」である。

1. 存在設計（最重要）

ARCの理想状態は：

ARCを使っていることを忘れられること

具体原則

契約後に残り日数表示は出さない

課金表示は常時出さない

UIは常に放送中心

ARCは主役にならない

トライアル期間中のみ

残り日数を最上部中央に表示

視認性を高くする

終了前に通知する

終了と同時に表示を完全に消す

契約後はARCは“空気”。

2. URL不変原則

βであっても公開URLは本番扱いとする。

絶対条件

ドメインは変更しない

パスは変更しない

β→本契約で変更しない

PC変更で変更しない

内部構造変更で変更しない

実装指針

Named Tunnel固定

旧URLはリダイレクトで永続

トンネルUUID再生成を勝手に行わない

URL生成は1回のみ

局にとってURLは“信用資産”。

3. 導入一回原則

ARCの導入は原則1回。

禁止事項

β終了時の再設定

契約時の再構築

PC移行時のURL再発行

サブスク移行での構造変更

設計条件

局IDは永続

サブスク状態は局IDに紐付け

PC依存設計にしない

局の最大損失は金銭ではなく、
リスナー混乱である。

4. 経済的信頼原則

βは技術実験である。

しかし以下は絶対に許容しない：

契約状態消失

二重課金

URL消失

状態不整合

トライアル強制終了による混乱

βでも経済的信頼は本番基準。

5. トライアル開始基準

トライアル開始条件は：

外部リスナーが実際に聴取した瞬間

内部LANテストでは開始しない。

理由：

本番利用開始を基準とする

局が安心して準備できるようにする

6. 引き継ぎ原則

ARCは壊れないことより、

壊れても復旧可能であること

を優先する。

必須構造

1コマンド診断出力

state可視化

トンネル状態可視化

nginx状態可視化

サブスク状態可視化

復旧可能性＝信用。

7. スケール原則

ARCは世界最大999局限定とする。

無限拡張しない

品質を守る

サポート崩壊を防ぐ

思想を守る

そのうち1局は原点である。

8. βの成功基準

β成功とは：

非ITスタッフが導入できる

URLが変わらない

β→契約で摩擦がない

ARCを意識せず運用できる

技術完成ではなく、
信用完成が成功基準。

9. 将来展開

999局到達後：

ARC2（思想継承＋構造刷新）

大型局用ARC（冗長構成対応）

ARCは段階進化型プロダクト。




文字化けが発生（UTF-8 / meta charset / コードポイント混入チェック）

🔧 現状：再生は復旧、UIは出るが表示の場所/濃さ/文言が仕様とズレ


<!-- DESIGN_END -->

## Snapshots (append-only)
## 2026-03-06 進捗

### Full House 機能 実装完了

Nginx limit_conn による同時接続制限を実装。

テスト設定

limit_conn arc_global_seats 2;

テスト結果

1. 2接続で満席状態作成
2. listen → Full Houseページへ遷移
3. Try again → listenへ復帰
4. 接続解放後 → 正常再生

理想挙動確認。

### 本番設定

limit_conn arc_global_seats 500;

### 次タスク

初期設定画面の

StationName

を

listen.html の

<h2 id="station">

へ反映させる。
## 2026-03-06 追記

### StationName の listen 反映 完了

初期設定画面で保存した `public.stationName` を
listen プレイヤー画面の `<h2 id="station">` へ反映する構造に修正完了。

### 修正方針
- `runtime/nginx/html/listen.html` の直編集はしない
- `templates/nginx/html/listen.html` を真実のソースとする
- `main.js` の `renderConfigsIfNeeded()` で `loadPublicConfig(userDataDir)` を読み、
  `public.stationName` を runtime 側へ描画する

### 設計整理
- 今回の局名の正は `public.stationName`
- `station.name` 保存拡張は今回は採用しない
- `public.slug` / `public.baseUrl` はこのタスクでは不要

### 反映確認
runtime 出力で以下を確認済み

```html
<h2 id="station">ASURADIO.SHINJO.jp</h2>

ARC 憲章追記
Analytics / Total Listening Sessions 実装状況

更新日: 2026-03-06

1. 現在の到達状態

ARC の管理画面に表示される 「トータルアクセス」カード を
Nginx の実ログと接続することに成功した。

真実のデータソースは以下。

runtime/logs/stream_access.log

このログは Nginx の

GET /asuradio

ストリームアクセスを記録しており、ARC はこのログを解析して
累計アクセス数を算出する。

現在の処理は以下。

stream_access.log
↓
GET /asuradio
↓
HTTP 200 / 206
↓
成功アクセスとしてカウント
↓
config.json analytics.totalListeningSessions に保存
↓
管理画面へ表示

UI表示は 完全に動作確認済み。

2. 現在の指標の意味

現在の値は Total Listening Sessions ではない。

実際は以下の指標に近い。

Total Stream Requests

理由

ストリーム再生中は
同一リスナーでも複数回の

GET /asuradio

が発生する。

例

10:13:41 GET /asuradio
10:13:42 GET /asuradio
10:13:43 GET /asuradio
10:13:44 GET /asuradio

これは 同一リスナーの再生継続通信である。

しかし現在の実装では
これがすべて 個別アクセスとしてカウントされる。

そのため

トータルアクセス = 再生開始回数

ではない。

3. 次段階の設計（Session化）

ARCの目標指標は

Total Listening Sessions

つまり

再生開始回数

である。

そのため次のルールで Session化 を行う。

Session定義

以下の組み合わせを同一リスナーとみなす

IP
User-Agent
Referer
Session window

同一リスナーが

30秒以内

に発生させた複数の

GET /asuradio

は 1セッションとしてカウントする

例

現在

GET /asuradio
GET /asuradio
GET /asuradio
GET /asuradio

↓

Session化

1 Listening Session
4. この方式を採用する理由

理由1
ストリーミング通信の再接続や分割GETを吸収できる

理由2
実装が軽く、ログ処理が高速

理由3
営業指標として十分な精度

理由4
Google Analytics 等の「セッション」概念に近い

5. ARC の最終Analytics指標

ARC が提供する標準指標

LISTENER
現在同時接続数
(Icecast)

TOTAL LISTENING SESSIONS
累計再生開始数
(Nginx access log)

LAST UPDATED
最終更新時刻
6. Analyticsデータ保存場所
config.json

構造

analytics
 ├ totalListeningSessions
 └ nginxAccess
      ├ offset
      ├ fileId
      └ lastScanAt
7. ARC の哲学

ARC の analytics は

軽量
ローカル
依存なし

である。

ARC は

Google Analytics
Cloud Analytics
外部サービス

には依存しない。

理由

小規模局でも導入可能

オフラインでも動作

個人情報を扱わない

ARC単体で完結

8. 現在の実装状態
機能	状態
stream_access.log取得	完了
UI表示	完了
config保存	完了
Session化	未実装
9. 次の実装タスク

次の修正

countSessionStartsFromAccessChunk()

を

Session解析アルゴリズム

に置換する。

処理

access.log
↓
/asuradio抽出
↓
IP / UA / Referer
↓
30秒window
↓
session生成
↓
totalListeningSessions++
10. この機能の重要性

この機能は ARC の

営業用指標

になる。

放送局は

累計再生数

をスポンサーに提示する。

そのため

Total Listening Sessions

は ARC の 最重要 analytics 指標である。

2026-03-06 Analytics Session化 実装 完了

完了内容:
- countSessionStartsFromAccessChunk() を Session解析アルゴリズムへ置換
- 対象は GET /asuradio の 200 / 206
- session key は IP + User-Agent + Referer
- 30秒以内の連続アクセスは 1 Listening Session として集約
- recentSessions を保存し、scan境界またぎも吸収
- UI上でトータルアクセス表示確認済み
- app.json への永続保存確認済み

保存先:
C:\Users\coppe\AppData\Roaming\asu-radio-control\config\app.json

保存確認:
analytics.totalListeningSessions = 88
analytics.nginxAccess.offset 保存済み
analytics.nginxAccess.fileId 保存済み
analytics.nginxAccess.lastScanAt 保存済み
analytics.nginxAccess.recentSessions 保存済み

結論:
Total Stream Requests ではなく
Total Listening Sessions に近い営業指標へ移行完了

2026-03-06 追記
Station Transfer / Restore 実装完了

ARC の PC間引き継ぎ構造の中核である
Station Transfer / Restore を実装完了。

目的

ARC を PC依存 ではなく
局ID（stationId）依存 へ移行する。

これにより

PCが故障しても復旧可能

契約状態を維持

固定URLを維持

配信継続性を確保

を実現する。

実装済み内容
1. deviceId 導入

ローカル app.json に device.deviceId を自動生成・保存。

保存先

C:\Users\coppe\AppData\Roaming\asu-radio-control\config\app.json

構造例

"device": {
  "deviceId": "dev_6dcbc6fcdbccd819cc1eead9f"
}

これにより

stationId = 局

deviceId = 端末

の分離が成立。

2. Transfer Station UI 追加

フッター左に以下を追加。

Station ID 表示

Transfer Station ボタン

Restore Station ボタン

Migration Key 入力欄

Run Restore ボタン

UI方針

左 = 局/移行情報

右 = 価格情報

という ARC の構造に整理。

3. Migration Key 発行

Transfer Station で
Cloudflare Worker の

POST /api/migration/create

を呼び出し、

ARC-XXXX-XXXX-XXXX

形式の Migration Key を発行。

特徴

15分TTL

KV保存

クリップボード自動コピー

stationId / deviceId 紐付け

確認済み。

4. Cloudflare Worker API 追加

Worker:

arc-billing-worker.arc-billing.workers.dev

に以下を実装。

create
POST /api/migration/create

役割

stationId

deviceId

を受け取り、一時 Migration Key を発行し KV に保存。

claim
POST /api/migration/claim

役割

stationId

migrationKey

newDeviceId

を受け取り、Worker 側で key を検証し、
局所有端末を新PCへ切替。

更新項目

ownership.ownerDeviceId
ownership.lastTransferredAt
5. Restore Station 実装

ARC 側で Restore Station → Run Restore により、

stationId

migrationKey

を元に claim API を実行し、復元成功を確認。

成功メッセージ確認済み。

Restore Station
Station restored successfully.
Station ID: d3a1b071239a
6. UI自動同期

Restore 成功時に

Station ID 表示を即時更新

入力欄を閉じる

refreshStatus()

location.reload()

で UI全体を同期する構造を追加。

これにより Restore 後の見た目と内部状態のズレを抑制。

実装上の重要整理
stationId の真実

現在の固定公開URL構造は slug ではなく stationId ベース。

例

https://asuradiocontrol.live/u/3114c8432530/listen

したがって URL固定原則は
stationId により維持される。

Worker KV キー整理

handleStatus() は

station:${stationId}

を真実としているため、
claim 側も同じキー体系へ統一済み。

今回完成したことの意味

ARC はこれにより

PC依存 → 局ID依存

へ一段進んだ。

運用フローは次の通り。

旧PC
Transfer Station
↓
Migration Key 発行
↓
新PC
Restore Station
↓
Migration Key 入力
↓
claim
↓
局復旧

これにより

PC故障時の復旧

新PC移行

契約状態維持

固定URL維持

が成立。

現時点の残課題
1. 旧PCの公開停止自動化

現在は Worker 側 ownership 更新までは通るが、
旧PC側が ownership mismatch を検知して

publicAccess disabled
LAN-only

へ落ちる処理は未完。

2. Restore UI の本格化

現状は最小構成。

将来的には

モーダル化

入力欄常設整理

Revoke

有効期限表示

などを追加可能。

3. Station ID 表示初期同期

一部ケースでフッターの Station ID が即時反映されない場合があり、
今後さらに同期整理余地あり。

ARC思想との一致

この機能は ARC の最重要思想

ARCはPCではなく局を管理する

を具体化した。

ARC の本体はハードウェアではなく

stationId

である。

PC は交換可能な実行端末に過ぎない。

進捗評価

この時点で ARC は

配信

HTTPS/Tunnel

Trial/Stripe

Analytics

Station Transfer / Restore

まで到達。

製品完成度はさらに上がり、
PC故障リスクに対する信用性が大きく向上した。

ARC 作業方針（追加）
1. 作業は必ず「最小単位」で進める

ARC の開発では、一度に大きな変更を行わない。

基本原則

1変更 = 1目的

1修正 = 1ファイルまたは1ブロック

1ステップごとに確認

禁止事項

複数機能を同時に変更

広範囲の置き換え

全体構造の一括修正

ARC は長期プロジェクトであり、
壊れにくい開発が最優先である。

2. 指示は「ピンポイント」で行う

作業指示は以下の形式を原則とする。

① バックアップ
② ファイルを開く
③ このブロックを探す
④ この部分だけ置き換える
⑤ 保存
⑥ 構文チェック
⑦ 動作確認

特に重要なルール

「どこでもいい」は禁止

行番号またはコードブロック指定

置き換え範囲を明確化

全体書き換えは禁止

3. 必ずバックアップを取る

変更前には必ずバックアップを作成する。

例

Copy-Item main.js main.js.bak_xxxxx

または

ARC_SNAPSHOT_YYYYMMDD

ARC は常に 復元可能状態を維持する。

4. 作業は必ず構文チェックを通す

保存後は必ず構文チェックを行う。

例

node -c main.js
node -c renderer.js

構文エラーを残した状態で次の作業に進まない。

5. APIは必ず単体テストする

ARCの外部APIは
UIを通す前に必ず直接テストする。

例

Invoke-RestMethod
curl

確認順序

API → 成功確認
↓
IPC
↓
UI

これにより原因特定を容易にする。

6. 成功状態を必ず保存する

動作確認が取れた段階で

Git commit
バックアップ
憲章更新

を必ず行う。

成功状態を保存することで
いつでも安全な地点へ戻れる。

7. UIは最後に作る

ARCでは

ロジック
↓
API
↓
IPC
↓
UI

の順で作る。

UIを先に作ると
原因特定が困難になるため。

8. ARCの最重要原則

ARCは以下を最優先とする。

壊れないこと > 機能が多いこと

ARCは

世界のコミュニティ局

IT知識のない局

が使用する。

そのため

安定性
復旧性
シンプルさ

を最優先とする。

9. 作業終了時の標準手順

作業終了時は必ず以下を行う。

ARC 開発引き継ぎメモ
セッション：2026-03-09（ARC UI v2 / Restore / Indicator）
0. セッション目的

ARC UI v2 の完成度を上げるため、

新UIと既存JSロジックの接続

Indicatorランプ

Listener / TotalListens

StationName

Restore UX

Footer Price接続

を実装。

1. 今回達成した実装
1.1 Listener / TotalListens 接続

UI v2 の以下要素を既存JSに接続済み。

HTML

listenerNumber
listenerCount
totalAccessDaily
totalAccessDate

JS

updateListeners(st)
getAnalyticsSummary()

表示

LIVE LISTENERS
TOTAL LISTENS
LAST UPDATE
1.2 Public Listen URL 接続

ARCの公開URL

https://asuradiocontrol.live/u/<stationId>/listen

と UI を接続。

表示

YOUR STATION LINK
COPY LINK
COPY LOCAL LINK
COPY EMBED CODE

Embed iframeも正常生成。

1.3 StationName 接続

UI

#arcPublicStationName

に対して、設定された

station.name

を表示。

1.4 Indicatorランプ完成

ARCのシステム状態を以下で表示。

STATION → SOURCE → STREAM → HTTP → HTTPS → TUNNEL → LISTENERS

接続状態

Lamp	判定
SOURCE	BUTT source接続
STREAM	Icecast
HTTP	nginx http
HTTPS	nginx https
TUNNEL	Cloudflare Tunnel

JS

setLamp()
setIndicatorLamps()
1.4.1 BUTT判定修正

誤

setLamp("lampButt", !!bi)

正

src (Icecast source) 存在判定
if (src) setLamp("lampButt", true)
else setLamp("lampButt", false)
1.5 Tunnel判定接続

新規追加

window.asu.getTunnelState()

JS

setLamp("lampTunnel", !!tunnelState.publicUrl)
1.6 FLOWレイアウト完成

Indicator UI

STATION ● SOURCE → STREAM → HTTP → HTTPS → TUNNEL ● LISTENERS

CSS調整

glow途切れ防止

overflow修正

height調整

1.7 Footer Price接続

HTML

footerPrice
footerMarket

JS

refreshBillingFooter()
getBillingInfo()

表示

¥7000 / mo
Market ¥10000

文字化け修正

ﾂ･ → ¥
1.8 Restore UX改善

従来

RESTORE
↓
input
↓
Run Restore

改善

[RESTORE STATION] [Migration Key] [Run Restore]

左カラムに移動。

HTML

restoreInlineHost

構造

TRANSFER STATION
RESTORE STATION  [key] [Run]
2. UI構造（現在）
ARC HEADER
   Station Name
   Setup

MAIN

HUD
  Local Time
  Live Listeners
  Total Listens

ON AIR

Public URL
Copy buttons

QR

Indicator Flow

FOOTER
  Backup Station
  Powered by
  Price
3. 現在の重大問題
3.1 Restore後にTRIALが再開始する

現象

Restore Station
↓
Station復元
↓
trialStartIfNeeded() 再実行
↓
TRIAL再開始

これは 設計違反

ARC思想

StationID単位で課金状態を保持

なので

Restore = 状態復元

であり

trial再開始はNG
想定原因
updateListeners()
↓
trialStartIfNeeded()

トリガー

first_listener_check

Restore後でも実行される。

必要な修正

trial開始条件に

billing.status == none

を追加。

もしくは

billing.trial.startedAt

存在チェック。

4. UI未実装要素
TRIAL残り日数表示

旧UIには存在

trialTop
trialTopText

表示仕様

TRIAL ACTIVE
XX DAYS LEFT

場所

UI最上部中央

TRIAL終了時

完全非表示
5. 次セッションの作業

優先順

① TRIAL再開始バグ修正

最重要。

trialStartIfNeeded()

条件見直し。

② TRIAL残り日数UI復帰
trialTop
trialTopText

を UI v2 に接続。

③ Restore UX微調整

input width

run button alignment

④ Indicator polish

glow

spacing

6. 重要ファイル

今回編集した主ファイル

UI
ui_v2/index.arcv2.html
ui_v2/styles.arcv2.css
Logic
renderer.js

主変更

Indicator
Billing footer
Restore UI
7. ARC設計思想（再確認）

ARCは

Power ON → Broadcast

システム。

重要ルール

Rule 1

StationID = identity

Rule 2

BillingはStationIDに紐付く

Rule 3

RestoreでTrial再開始は禁止

8. 現在の完成度

ARC

Core System 95%

UI v2

90%

残り

Trial UX

のみ。

9. 次チャット開始時の最初の作業

最初にこれを確認

renderer.js
trialStartIfNeeded
updateListeners

TRIAL再点火ロジック修正。

右上のセットアップページとそのロジックを作る。
UX導線
①初期ARCインストール時、セットアップボタン以外は暗くなり操作不能・セットアップボタンだけが点滅。
②セットアップボタンクリックでポップアップWINDOW開く。
③WINDOW内、上から順に
1⃣BUTTDOWNLOADボタン 
2⃣BUTT接続支援（旧UIにコピーカード有、そのまま移行）BUTTの再生ボタンを押して接続成功したら点滅終了。
3⃣STATION NAME入力・点滅開始
保存
が並ぶ。
1⃣から3⃣は完了するごとに点滅が終了し、STATIONNAME保存完了で「SUCCESS！WELCOME TO ARC」
④Window自動閉じ・メイン画面通常表示・操作可能・QR点滅
⑤外部から初接続観測でTRIAL開始・QR点滅終了

この仕様にする。

ARC開発ルール（2026-03 Setup実装反省）

UI導線ロジックは必ず renderer.js に実装する。HTML内scriptは禁止。

HTMLは表示構造のみ。状態管理ロジックを入れない。

新機能は必ず「最小構成 → 動作確認 → 拡張」の順で実装する。

既存ロジック（保存・接続・課金等）に依存する処理は renderer.js 側で接続する。

UI変更前には必ず git commit を行い、戻れる状態を作る。

実験コードは必ずコミット単位で分離する（experiment / revert可能）。

1機能 = 1責務。HTML・CSS・JSの責任境界を混在させない。

既存動作を壊す可能性がある変更は、UIではなくロジック側から検証する。

導線UIはまず「開く / 閉じる」だけの最小機能から作る。

状態管理は localStorage ではなく ARCロジック状態を基準とする。

成功判定（保存成功など）は既存ロジックの結果を使う。推測判定は禁止。

HTML内タイマー / polling による状態判定は禁止。

UIは renderer.js のイベント結果のみで遷移する。

UX導線は必ず「壊れてもメイン機能が動く構造」にする。

新UIを作る時は旧UIロジックをコピーせず再接続する。

renderer.js の責務を中心に設計し、HTMLから制御しない。

差分確認（git diff）を行ってから次の作業に進む。

実装途中で構造が崩れた場合は即 revert を優先する。

UI導線変更は必ずスクリーン動作確認後に保存する。

ARCは「壊れない構造」を最優先とし、機能追加はその後に行う。

2026.03.11追加
追加ルール

価格表示ロジックは renderer.js のみ で管理する

既存の footerPrice / footerMarket を優先再利用し、新規DOM追加は最後の手段にする

価格UIは SaaS比較表を作らず、フッター右下の最小表示で参加心理を作る

999局上限のUI制御は 表示層の安全制御 とし、最終的な販売停止判定は課金サーバー側でも必ず持つ

CHECKOUT 導線は既存の window.asu.getCheckoutUrl() -> window.asu.openExternal(url) を壊さない

残り10局以下は 通常Checkoutを止めて手動導入 に切り替える

999到達時は ARC IS CURRENTLY FULL を表示し、自動販売を停止する

UI状態は normal / final_availability / sold_out の3状態で扱う

フッター改修時は、まず 既存CSSと既存HTML構造を確認 し、推測で幅や列を触らない

レイアウト崩れは、文字列変更ではなく 親コンテナ幅・grid/flex構造・列定義 を確認してから直す

ui_v2/index.arcv2.html が実際の読込先であり、index.html 系は本命ではない

.bak 系ファイルは参照対象にしても、修正対象にはしない

価格導線変更前には必ず git保存またはZIP退避 を行う

新しい販売導線を入れる時は、まず 既存の checkout 分岐 を確認してから最小置換する

最後の10局は「販売停止」ではなく 審査付き導入フェーズ として扱う

契約後は将来的に YOUR LOCKED PRICE を主表示にする前提で設計する

joinedRaw の元データは getBillingInfo() の返却値を確認してから確定する

UIで使う局数判定キーは推測固定せず、ログまたは返却構造確認後に確定する

フッター右下価格表示は CURRENT / NEXT / FINAL / STATIONS の思想を維持する

追加より既存置換を優先し、価格ロジックの二重化を作らない

ARC開発状況（2026-03-11 保存用）
現在の達成状態

ARCは以下の状態に到達している。

1 ARCコア

完成済み

Icecast 自動起動

Nginx 自動起動

Cloudflare Tunnel 自動接続

HTTPS 公開URL生成

stationId 自動生成

固定 listen URL 発行

例

https://asuradiocontrol.live/u/{stationId}/listen
2 プレイヤー

listen.html

機能

PLAY

STOP

RECONNECT

STYLE（テーマ切替）

テーマ

theme-default
theme-arc

テーマ状態

localStorage
arc-listen-theme

で保存される。

3 埋め込み

ARC UIから生成

COPY LINK
COPY LOCAL LINK
COPY EMBED CODE

embed例

<iframe src="https://asuradiocontrol.live/u/{stationId}/listen"></iframe>

確認済み

公開URL

LAN URL

embed

すべて動作。

4 analytics

動作確認済み

LIVE LISTENERS
TOTAL LISTENS

nginx access log 解析

現在値

491 listens
5 UI

ARC UI v2

表示

LOCAL TIME
LIVE LISTENERS
TOTAL LISTENS

リンク

COPY LINK
COPY EMBED
TRANSFER STATION
RESTORE STATION
BACKUP STATION
6 build

Electron build 成功

生成物

dist/win-unpacked
dist/Asu Radio Control Setup.exe

確認済み

unpacked 実行 OK

installer 生成 OK