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

Phase 1（契約49局まで）
月額 10,000円（JPY）
→ 早期導入価格
→ 契約時価格は永久固定

Phase 2（契約99局まで）
月額 12,000円（JPY）
→ 契約時価格は永久固定

Phase 3（契約149局まで）
月額 14,000円（JPY）
→ 契約時価格は永久固定

Phase 4（契約199局まで）
月額 16,000円（JPY）
→ 契約時価格は永久固定

Phase 5（契約199局まで）
月額 18,000円（JPY）
→ 契約時価格は永久固定

Phase 5（契約249局まで）
月額 20,000円（JPY）
→ 契約時価格は永久固定

Phase 6（250局以上・日本市場本格）
最終価格 22,000円
22,000円の意味：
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


<!-- DESIGN_END -->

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

Phase 1（契約49局まで）
月額 10,000円（JPY）
→ 早期導入価格
→ 契約時価格は永久固定

Phase 2（契約99局まで）
月額 12,000円（JPY）
→ 契約時価格は永久固定

Phase 3（契約149局まで）
月額 14,000円（JPY）
→ 契約時価格は永久固定

Phase 4（契約199局まで）
月額 16,000円（JPY）
→ 契約時価格は永久固定

Phase 5（契約199局まで）
月額 18,000円（JPY）
→ 契約時価格は永久固定

Phase 5（契約249局まで）
月額 20,000円（JPY）
→ 契約時価格は永久固定

Phase 6（250局以上・日本市場本格）
最終価格 22,000円
22,000円の意味：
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


<!-- DESIGN_END -->

## Snapshots (append-only)

---

### Snapshot 2026-03-03 14:31:05
## 1) 現在の起動状態（自動スナップショット） - time: 2026-03-03 14:31:05 - project: C:\Users\coppe\asu-radio-control - runtime: C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime - electron: pid=32192 cmd=C:\Users\coppe\asu-radio-control\node_modules\electron\dist\electron.exe . - nginx: pid=34484 cmd="C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx\nginx.exe" -p C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime... - icecast: pid=17748 cmd=C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.exe -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.xml - cloudflared: pid=31048 cmd=C:\Users\coppe\asu-radio-control\runtime\cloudflared\cloudflared.exe tunnel --config C:\Users\coppe\.cloudflared\config.yml run asuradiocontrol - ports: 8000/8080/8443 - healthz: http(8080)=200 / https(8443)=FAIL(cert?)  ~~~   TCP         0.0.0.0:8000           0.0.0.0:0              LISTENING       17748   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       34152   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       34152   TCP         127.0.0.1:8000         127.0.0.1:49742        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:49748        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:49754        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50889        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50895        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50903        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50909        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51218        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51224        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51230        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51238        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51244        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51720        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51726        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51732        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51738        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51745        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51751        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51757        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51763        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51776        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51782        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51796        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51802        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51809        ESTABLISHED     17748   TCP         127.0.0.1:8000         127.0.0.1:51816        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51822        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51834        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51842        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53090        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53096        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53104        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53925        ESTABLISHED     17748   TCP         127.0.0.1:8000         127.0.0.1:58024        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59085        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59091        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59097        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59103        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59109        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59319        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59325        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59333        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59339        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59345        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59352        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:63922        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:63928        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:63934        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:63940        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:63946        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:49744        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:49750        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:49756        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50891        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50897        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50905        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50911        TIME_WAIT       0 ~~~  ### nginx.conf head ~~~nginx worker_processes  1; worker_rlimit_nofile 65535;  events {   worker_connections 8192;   multi_accept on; }  http {   include       mime.types;   default_type  application/octet-stream;    access_log  "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_access.log";   error_log   "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_error.log";    sendfile on; ~~~ 

---

### Snapshot 2026-03-03 14:32:51
## 1) 現在の起動状態（自動スナップショット） - time: 2026-03-03 14:32:51 - project: C:\Users\coppe\asu-radio-control - runtime: C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime - electron: pid=32192 cmd=C:\Users\coppe\asu-radio-control\node_modules\electron\dist\electron.exe . - nginx: pid=34484 cmd="C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx\nginx.exe" -p C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime... - icecast: pid=17748 cmd=C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.exe -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.xml - cloudflared: pid=31048 cmd=C:\Users\coppe\asu-radio-control\runtime\cloudflared\cloudflared.exe tunnel --config C:\Users\coppe\.cloudflared\config.yml run asuradiocontrol - ports: 8000/8080/8443 - healthz: http(8080)=200 / https(8443)=FAIL(cert?)  ~~~   TCP         0.0.0.0:8000           0.0.0.0:0              LISTENING       17748   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       34152   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       34152   TCP         127.0.0.1:8000         127.0.0.1:49670        ESTABLISHED     17748   TCP         127.0.0.1:8000         127.0.0.1:50604        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50610        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50617        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50641        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50648        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50654        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50668        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50674        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50681        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50694        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50700        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50706        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:50719        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51218        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51224        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51230        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51238        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51244        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51830        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51853        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52053        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52059        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52065        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52071        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52077        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52084        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52090        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52096        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52102        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52108        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53925        ESTABLISHED     17748   TCP         127.0.0.1:8000         127.0.0.1:57971        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57979        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57998        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:58598        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:58612        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:58618        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:58624        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:62921        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:62927        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:62935        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:62942        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50600        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50606        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50612        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50619        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50625        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50637        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50643        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50650        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50656        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50664        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50670        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50676        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50683        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:50690        TIME_WAIT       0 ~~~  ### nginx.conf head ~~~nginx worker_processes  1; worker_rlimit_nofile 65535;  events {   worker_connections 8192;   multi_accept on; }  http {   include       mime.types;   default_type  application/octet-stream;    access_log  "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_access.log";   error_log   "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_error.log";    sendfile on; ~~~ 

---

### Snapshot 2026-03-03 14:44:35
## 1) 現在の起動状態（自動スナップショット） - time: 2026-03-03 14:44:35 - project: C:\Users\coppe\asu-radio-control - runtime: C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime - electron: pid=32192 cmd=C:\Users\coppe\asu-radio-control\node_modules\electron\dist\electron.exe . - nginx: pid=34484 cmd="C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx\nginx.exe" -p C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime... - icecast: pid=17748 cmd=C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.exe -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.xml - cloudflared: pid=31048 cmd=C:\Users\coppe\asu-radio-control\runtime\cloudflared\cloudflared.exe tunnel --config C:\Users\coppe\.cloudflared\config.yml run asuradiocontrol - ports: 8000/8080/8443 - healthz: http(8080)=200 / https(8443)=FAIL(cert?)  ~~~   TCP         0.0.0.0:8000           0.0.0.0:0              LISTENING       17748   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       34152   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       34152   TCP         127.0.0.1:8000         127.0.0.1:53925        ESTABLISHED     17748   TCP         127.0.0.1:8000         127.0.0.1:56390        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59856        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:56355        ESTABLISHED     34152   TCP         127.0.0.1:8080         127.0.0.1:56392        TIME_WAIT       0   TCP         127.0.0.1:8080         127.0.0.1:60384        TIME_WAIT       0   TCP         127.0.0.1:8443         127.0.0.1:60386        TIME_WAIT       0   TCP         127.0.0.1:53925        127.0.0.1:8000         ESTABLISHED     10540   TCP         127.0.0.1:56342        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56343        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56344        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56345        127.0.0.1:8443         TIME_WAIT       0   TCP         127.0.0.1:56350        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56354        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56355        127.0.0.1:8080         ESTABLISHED     31048   TCP         127.0.0.1:56356        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56361        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56362        127.0.0.1:8443         TIME_WAIT       0   TCP         127.0.0.1:56378        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56388        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56389        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:56391        127.0.0.1:8080         TIME_WAIT       0   TCP         127.0.0.1:56393        127.0.0.1:8443         TIME_WAIT       0   TCP         127.0.0.1:59857        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:59858        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:59859        127.0.0.1:8443         TIME_WAIT       0   TCP         127.0.0.1:59861        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:59864        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60374        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60375        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60376        127.0.0.1:8443         TIME_WAIT       0   TCP         127.0.0.1:60377        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60380        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60381        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60382        127.0.0.1:8000         TIME_WAIT       0   TCP         127.0.0.1:60383        127.0.0.1:8080         TIME_WAIT       0   TCP         127.0.0.1:60385        127.0.0.1:8443         TIME_WAIT       0 ~~~  ### nginx.conf head ~~~nginx worker_processes  1; worker_rlimit_nofile 65535;  events {   worker_connections 8192;   multi_accept on; }  http {   include       mime.types;   default_type  application/octet-stream;    access_log  "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_access.log";   error_log   "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_error.log";    sendfile on; ~~~ 

### Git Snapshot 2026-03-03 14:44:36

## Git Snapshot - branch: dev-next - head: acf4541 ui: stronger onboarding blink for public setup card (arc-blink-yellow)  ### Changed Files (git status --porcelain) ~~~  M index.html  M main.js  M package-lock.json  M preload.js  M renderer.js  M tunnel_manager.js ?? _main_ln.txt ?? handoff/ ?? index.htm ?? index.html.bak ?? index.html.broken ?? index.html.pre_onb ?? index.html.safe ?? renderer.js.broken.bak ?? renderer.js.pre_onb ~~~  ### Diff Summary (git diff --stat) ~~~  index.html        |  37 ++-------------  main.js           | 127 +++++++++++++++++++++++++++++++++++++++++++++------  package-lock.json |  17 +++++--  preload.js        |   2 +-  renderer.js       | 132 ++++++++++++++++++++++++++++++++----------------------  tunnel_manager.js |   4 +-  6 files changed, 211 insertions(+), 108 deletions(-) ~~~ 


---

### Snapshot 2026-03-04 19:10:18
## 1) 現在の起動状態（自動スナップショット） - time: 2026-03-04 19:10:18 - project: C:\Users\coppe\asu-radio-control - runtime: C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime - electron: pid=24936 cmd=C:\Users\coppe\asu-radio-control\node_modules\electron\dist\electron.exe . - nginx: pid=30996 cmd="C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx\nginx.exe" -p C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\nginx -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime... - icecast: pid=31428 cmd=C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.exe -c C:\Users\coppe\AppData\Roaming\asu-radio-control\runtime\icecast\icecast.xml - cloudflared: pid=37428 cmd=C:\Users\coppe\asu-radio-control\runtime\cloudflared\cloudflared.exe tunnel --config C:\Users\coppe\.cloudflared\config.yml run asuradiocontrol - ports: 8000/8080/8443 - healthz: http(8080)=200 / https(8443)=FAIL(cert?)  ~~~   TCP         0.0.0.0:8000           0.0.0.0:0              LISTENING       31428   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       37956   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       33444   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       30512   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       23544   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       35144   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       31500   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       36020   TCP         0.0.0.0:8080           0.0.0.0:0              LISTENING       20136   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       20136   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       35144   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       36020   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       30512   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       37956   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       23544   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       33444   TCP         0.0.0.0:8443           0.0.0.0:0              LISTENING       31500   TCP         127.0.0.1:8000         127.0.0.1:49948        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:49962        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51533        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:51995        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52001        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52005        ESTABLISHED     31428   TCP         127.0.0.1:8000         127.0.0.1:52008        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52014        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52020        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52673        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52679        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52685        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52691        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:52699        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:53324        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56065        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56071        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56077        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56083        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56091        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56851        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56859        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56870        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56876        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56882        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:56970        ESTABLISHED     31428   TCP         127.0.0.1:8000         127.0.0.1:56972        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57490        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57496        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57503        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57509        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:57517        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59353        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59366        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:59372        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61189        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61229        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61235        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61241        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61251        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61260        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:61796        TIME_WAIT       0   TCP         127.0.0.1:8000         127.0.0.1:62794        TIME_WAIT       0 ~~~  ### nginx.conf head ~~~nginx worker_processes  auto; worker_rlimit_nofile 65535;  events {   worker_connections 8192;   multi_accept on; }  http {   include       mime.types;   default_type  application/octet-stream;    access_log  "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_access.log";   error_log   "C:/Users/coppe/AppData/Roaming/asu-radio-control/runtime/logs/nginx_error.log";    sendfile on; ~~~ 
