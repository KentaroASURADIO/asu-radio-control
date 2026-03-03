# Decision Log (append-only)

## Rules
- 状態は snapshot に書く
- 戦略は design-conditions.md に書く
- ここは「判断理由」だけを書く

---

## Initial Direction Shift
目的：
毎回の確認作業を自動化し、引き継ぎコストを最小化する。

決定：
- snapshot.ps1 を作成
- append.ps1 で設計条件を固定化
- 戦略と状態を分離する構造に変更

理由：
作業時間の大半が「再確認」に消えていたため。
