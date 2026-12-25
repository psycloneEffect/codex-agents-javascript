# JavaScript / TypeScript個人開発向け サブエージェント構成（Codex版）

人間がOrchestratorに徹し、実作業を7体のサブエージェントに委譲するための定義一式です。導入手順は [README.md](./README.md) にあります。ここでは設計意図と運用の仕方を説明します。

## 7体の役割と配分

| エージェント | 役割 | 書き込んでよい範囲 | 使うスキル | reasoning effort |
| --- | --- | --- | --- | --- |
| `librarian` | ライブラリ選定・API調査・バージョン互換 | ノートのみ | — | medium |
| `implementer` | 実装 | テスト以外 | `refactor` | medium |
| `test-author` | テスト作成 | テストファイルのみ | `test-gen` `edge-case-finder` `e2e-scenario` | medium |
| `test-runner` | テスト実行と失敗の要約 | なし | — | 既定 |
| `debugger` | 原因究明と最小修正 | あり | — | high |
| `reviewer` | レビュー | ノートのみ | `code-review` `security-check` `perf-review` `naming-review` | high |
| `documenter` | JSDoc / README / CHANGELOG | ドキュメント | `doc-gen` `readme-update` `changelog-writer` `api-doc` | low |

配分には意図があります。**判断の質が成果を左右する役割（debugger, reviewer）はeffortを高く、手順が明確な役割（implementer, test-author）は中程度に、文章を書き写す役割（documenter）は低く** しています。メインのセッションはあなたが指揮に専念する場所です。モデルの変え方はREADMEの「モデルとコストの設定」を参照してください。

## 権限の分離が設計の中心

この構成の要は、役割分担そのものより **書き込み範囲の非対称性** にあります。

- `implementer` はテストを触れない → テストを書き換えて通す事故が起きない
- `test-author` は実装を触れない → テストを実装に迎合させる事故が起きない
- `reviewer` と `test-runner` はファイルを変更しない → 指摘と修正が混ざらない

単一のエージェントに全部やらせると、これらは静かに混線します。分けることで、判断が必要な場面が必ずあなたのところに上がってきます。それがOrchestratorでいるということです。

**3つとも、エージェントへの指示（`developer_instructions`）による約束です。** Codexのカスタムエージェントは `sandbox_mode` を上書きできず、親のセッションと同じサンドボックスで動きます。そのため、Claude Code版のようにツールの制限で読み取り専用にすることはできません。

### テストファイルの範囲

JavaScriptではテストを実装の隣に置くことが多いため、ディレクトリだけでは区別できません。この定義集では次をテストファイルとして扱います。

- `tests/` `test/` `__tests__/` `e2e/` の配下
- `*.test.*` と `*.spec.*`

## 1サイクルの回し方

```text
1. あなた: 何を作るかを決める（ここは委譲しない）
   ↓ 必要なら
2. librarian エージェントで、このユースケースに合うHTTPクライアントを比較して。標準の fetch で足りるかも見て
   ↓ あなたが採用を決定
3. メインのセッションで方針を相談して固める
   ↓ あなたが計画を承認
4. implementer エージェントで、承認した方針どおりに実装して
   ↓
5. test-author エージェントで、追加された機能のテストを書いて
   ↓
6. test-runner エージェントで、テストを回して
   ↓ 失敗したら
7. debugger エージェントで、この失敗を直して → 6に戻る
   ↓ 通ったら
8. reviewer エージェントで、今回の変更をレビューして
   ↓ あなたが指摘の採否を決定
9. documenter エージェントで、JSDocとREADMEを更新して
   ↓
10. $commit-msg → あなたがコミット
```

依存パッケージの追加は、2で決めてからあなたが `npm install` を承認します。`implementer` には勝手に追加しないよう指示してあり、`.codex/rules/default.rules` でも承認を求めるようにしています。

## エージェントとスキルの使い分け

| | エージェント | スキル |
| --- | --- | --- |
| 何か | 独立した文脈で働く担当者 | 手順書と補助スクリプト |
| 置き場所 | `.codex/agents/*.toml` | `.agents/skills/<名前>/SKILL.md` |
| 呼び方 | 「reviewer エージェントで〜」 | `$code-review` |
| 向く場面 | 出力が長い、役割を絞りたい、並列にしたい | 今の会話のまま、決まった手順で片付けたい |

Codexのエージェント定義には、起動時に読み込むスキルを指定する欄がありません。そのため、各エージェントの指示の末尾に「使うスキル」として、最初に読む `SKILL.md` を書いてあります。

機械的に判定できるもの（空の `catch`、`var`、ループ内のDB呼び出しなど）はスクリプトが拾い、文脈が要る判断はCodexが行います。スクリプトの結果は手がかりであって結論ではありません。

## 蓄積させる

育てる場所は3つあります。

| 場所 | 書くもの | 書く人 |
| --- | --- | --- |
| `docs/agent-notes/` | レビューの傾向、ライブラリの採否と理由 | `reviewer` と `librarian` |
| `.agents/skills/code-review/checklist.md` | 繰り返し指摘した内容を規約にしたもの | あなた（Codexが提案） |
| `.agents/skills/deploy-checklist/incidents.md` | 過去の障害と確認すべきこと | あなた（Codexが提案） |

Claude Code版ではエージェントの記憶機能（`memory: project`）を使っていましたが、Codexには同じ仕組みがないため、通常のファイルに置き換えています。

## 制約を機械的に強制したい場合

指示による約束は100%の保証ではありません。確実に止めたい場合は、Codexのフック（`.codex/hooks.json`）を使います。`PreToolUse` フックはシェルコマンドや `apply_patch` の実行前に呼ばれ、`permissionDecision` に `"deny"` を返すと実行を止められます。

ただし、フックはプロジェクト全体に効き、エージェントごとには分けられません。「implementerだけテストを触れない」といった役割ごとの制限は作れないので、全員に共通で禁じたいもの（`.env` への書き込みなど）に使うのが現実的です。書式は [フックの公式ドキュメント](https://developers.openai.com/codex/hooks) を参照してください。

まずはフックなしで運用し、実際に越境が起きてから足すのがおすすめです。

## 意図的に入れていないもの

- **planner** — 方針決定はあなたが握るべき部分なので、専用エージェントを作ると委譲しすぎになります。メインのセッションで相談してください
- **explorer** — Codexには組み込みの `explorer` があり、コードベースの探索を担当します。`librarian` は外部ライブラリ調査に特化させ、役割の重複を避けています
- **フレームワーク専用のエージェント** — React用、Next.js用などは分けていません。違いは `AGENTS.md` に書けば全員に伝わります
