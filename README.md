# codex-agents-javascript

JavaScript / TypeScript個人開発向けの、OpenAI Codex用サブエージェントとスキルの定義集です。実装・テスト・レビュー・ドキュメントといった役割を7体のサブエージェントに分担させ、人間はOrchestrator（指揮役）として判断だけに専念できるようにします。

Claude Code版の [claude-agents-javascript](https://github.com/psycloneEffect/claude-agents-javascript) をCodex用に作り直したものです。役割ごとの設計意図や運用サイクルは [SETUP.md](./SETUP.md) を参照してください。このREADMEは導入手順に絞っています。

---

## 前提条件

| 項目 | 内容 |
| --- | --- |
| Codex | CLI、IDE拡張、またはデスクトップアプリ。カスタムサブエージェントとスキルに対応した版 |
| 認証 | ChatGPTアカウント、またはOpenAIのAPIキー |
| Node.js | 22以上（スキルの補助スクリプトが使います。追加パッケージは不要） |
| 対象プロジェクト | JavaScriptまたはTypeScript。`git` 管理下だとレビュー系が本領を発揮します |

サブエージェントはそれぞれが自分でモデルとツールを使うため、並列で回すとトークン消費がまとまって増えます。

---

## インストール

### 手順1. 定義ファイルを配置する

対象プロジェクトに、エージェント・スキル・コマンドルールをコピーします。

```bash
cd /path/to/your-project
mkdir -p .codex/agents .codex/rules .agents/skills
cp /path/to/codex-agents-javascript/.codex/agents/*.toml .codex/agents/
cp -r /path/to/codex-agents-javascript/.agents/skills/. .agents/skills/
cp -n /path/to/codex-agents-javascript/.codex/rules/default.rules .codex/rules/default.rules
```

`skills/_shared/` は全スキルの補助スクリプトが使う共通処理です。スキルを選んでコピーする場合も、必ず一緒に置いてください。

既に `.codex/rules/default.rules` がある場合は上書きされないので、`prefix_rule` を手で足してください。

<details>
<summary>全プロジェクトで使う（個人用の <code>~/.codex</code> と <code>~/.agents</code> に置く）場合</summary>

スキルの手順は、プロジェクトルートからの相対パス `node .agents/skills/...` で書かれているため、コピー後に置き換えが必要です。

```bash
mkdir -p ~/.codex/agents ~/.agents/skills
cp /path/to/codex-agents-javascript/.codex/agents/*.toml ~/.codex/agents/
cp -r /path/to/codex-agents-javascript/.agents/skills/. ~/.agents/skills/
perl -pi -e 's#node \.agents/skills/#node ~/.agents/skills/#g' ~/.agents/skills/*/SKILL.md ~/.codex/agents/*.toml
```

</details>

### 手順2. AGENTS.md を置く

プロジェクトルートに配置します。**このファイルはメインのセッションにも全サブエージェントにも読み込まれるため、共通規約はここに一元化します。** 既に `AGENTS.md` がある場合は、必要な節だけ書き写してください。

```bash
cp -n /path/to/codex-agents-javascript/AGENTS.md.template ./AGENTS.md
```

コピーしたら中身を自分の環境に合わせて編集してください（後述の「環境に合わせる」を参照）。

### 手順3. プロジェクトを信頼済みにして、Codex を再起動する

Codexは、信頼済みのプロジェクトでしか `.codex/` 以下のプロジェクト設定（設定ファイル、ルール、フック）を読み込みません。初回起動時の確認で信頼してください。スキルやエージェントが現れない場合は、Codexを再起動します。

### 手順4. 動作確認

補助スクリプトが動くことを確かめます。

```bash
node .agents/skills/dev-skills/scripts/skill-registry.mjs audit
```

次に、プロジェクトディレクトリでCodexを起動し、入力欄に `$` を打ちます。補完候補に `code-review` などのスキルが並べば認識されています。エージェントは名前を指定して1体呼んで確かめます。

```
test-runner エージェントでテストを回して、結果を教えて
```

---

## 環境に合わせる

以下は実環境に合わせてください。ここがズレていると、エージェントが存在しないコマンドを叩こうとします。

### 1. `package.json` の `scripts`

エージェントは `npx` ではなくnpmスクリプトを通してツールを呼びます。対象プロジェクトにない場合は足してください（下は **ESLint + Prettier + tsc + Vitest** の例。各ツールのインストールと設定は別途必要です）。

```json
{
  "scripts": {
    "lint": "eslint .",
    "format": "prettier --write .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

| 前提 | 使っていなければ差し替える |
| --- | --- |
| ESLint + Prettier | Biome（`biome check .` / `biome format --write .`） |
| Vitest | Jest（`jest`）、`node --test` |
| `tsc --noEmit` | `vue-tsc --noEmit`、`astro check` など |

スクリプト名を揃えておけば、中身のツールを替えてもエージェント側の変更は不要です。

`.agents/` に入る補助スクリプトが自分のプロジェクトのLintや整形の対象にならないよう、ESLintの `ignores` と `.prettierignore` に `.agents/` を加えておきます。

### 2. `AGENTS.md`

Node.jsの下限、モジュール形式、JavaScriptかTypeScriptか、ディレクトリ構成を実態に合わせます。

### 3. npm以外のパッケージマネージャー

pnpm / yarn / bunを使う場合は、`AGENTS.md` のコマンドと `.codex/rules/default.rules` の `npm` の規則を書き換えます。エージェントはロックファイルを見てコマンドを選びますが、ルールは自動では変わりません。

### 任意の調整

- **`.agents/skills/code-review/checklist.md`** — §4と§5にチーム固有の規約を書き足す。レビューの質に最も効きます
- **`.agents/skills/deploy-checklist/incidents.md`** — 過去の障害を書いておくと、デプロイ前の確認項目に入る（書式は同スキルの `SKILL.md`）
- **各エージェントの `model_reasoning_effort`** — コストを抑えたい場合は下げる（次項）

---

## 同梱の権限設定

Codexでは、ファイルの書き込みとネットワークはサンドボックス（`sandbox_mode`）で、サンドボックスの外で実行するコマンドは `.codex/rules/default.rules` で制御します。

| 扱い | 対象 |
| --- | --- |
| 毎回確認（`prompt`） | パッケージの追加・削除・更新、`npx` |
| 禁止（`forbidden`） | `npm publish`、グローバルインストール |

サンドボックスは `workspace-write`、承認は `on-request` を想定しています。ユーザー設定（`~/.codex/config.toml`）か起動時のオプションで指定してください。

**Claude Code版との違い:**

- `.env` の読み取りを禁止する設定は同梱していません。Codexにはファイル単位で読み取りを禁じる仕組み（権限プロファイルの `filesystem` に `"deny"` を指定する方法）がありますが、ユーザー設定側で行うものなので、必要なら [設定リファレンス](https://developers.openai.com/codex/config-reference) を見て追加してください。同梱の `AGENTS.md` でも `.env` の扱いを禁止事項にしています
- ルール機能はCodex側で実験的な扱いです。仕様が変わったら公式ドキュメントに合わせてください

`env-check` スキルは `.env` を読みますが、スクリプトが出力するのはキー名だけで、値は出しません。

---

## モデルとコストの設定

| エージェント | reasoning effort | 理由 |
| --- | --- | --- |
| `debugger` / `reviewer` | high | 判断の質が成果を左右する |
| `implementer` / `test-author` / `librarian` | medium | 手順が明確 |
| `documenter` | low | コードから事実を書き写す |
| `test-runner` | 既定 | 出力を要約するだけ |

モデルは指定していないので、メインのセッションと同じものを使います。エージェントごとに変えたい場合は、各TOMLに `model = "..."` を足します。サブエージェントのモデルを一括で変えたい場合は、`config.toml` に置きます。

```toml
[agents]
default_subagent_model = "<モデル名>"
default_subagent_reasoning_effort = "medium"
```

---

## 基本の使い方

### エージェント

**Codexは、頼まれたときしかサブエージェントを使いません。** エージェント名を明示して頼むのがOrchestratorの基本動作です。

```
implementer エージェントで、承認した方針どおりに実装して
reviewer エージェントで、今回の変更をレビューして
```

独立した作業は並列化できます。

```
認証・DB・API の3モジュールを、それぞれ別のサブエージェントで並列に調査して
```

CLIでは `/subagents` で、動いているサブエージェントのスレッドを切り替えられます。一連の流れは [SETUP.md](./SETUP.md) の「1サイクルの回し方」にまとめてあります。

### スキル

`$スキル名` で直接呼べます（CLIでは `/skills` から選ぶこともできます）。迷ったら `$dev-skills` に頼むと、合うスキルを選ぶか、複数を順に実行します。

```
$code-review src/cart.js
$dev-skills PR 出す前に一通りチェックして
```

| 分類 | スキル |
| --- | --- |
| レビュー | `code-review` `security-check` `perf-review` `naming-review` |
| テスト | `test-gen` `edge-case-finder` `e2e-scenario` |
| ドキュメント | `doc-gen` `readme-update` `changelog-writer` `api-doc` |
| リファクタリング | `refactor` `type-strengthen` `sql-optimize` |
| デプロイ・運用 | `deploy-checklist` `rollback-guide` `env-check` |
| 管理 | `commit-msg` `pr-description` `task-breakdown` |
| 親（ハブ） | `dev-skills` |

補助スクリプトは単体でも動きます。`--help` で使い方が出ます。

```bash
node .agents/skills/code-review/scripts/review.mjs src
```

コードの解析は依存なしの軽量スキャナで行っており、完全な構文解析ではありません。誤検知と見逃しがある前提で、最終判断はCodexがコードを読んで行います。

---

## Claude Code と併用する

規約は `AGENTS.md` を正本にし、Claude Code用の `CLAUDE.md` からは取り込むだけにすると、1か所の修正で両方に効きます。

```markdown
<!-- CLAUDE.md -->
@AGENTS.md
```

同じ作業ツリーを両方に同時に書き換えさせると変更が衝突します。git worktreeで作業場所を分けるか、実装とレビューのように役割で分けてください。

---

## トラブルシューティング

**スキルが `$` 補完に出てこない**
`.agents/skills/<スキル名>/SKILL.md` に置かれているか、フロントマターの `name` と `description` があるかを確認し、Codexを再起動してください。

**エージェントが呼ばれない**
Codexは名前を指定して頼まれたときだけサブエージェントを使います。依頼文にエージェント名（`reviewer` など）を入れてください。名前はTOMLの `name` で決まり、ファイル名ではありません。

**`.codex/` の設定やルールが効かない**
プロジェクトが信頼済みになっていません。信頼していないプロジェクトでは、`.codex/` 以下のプロジェクト設定は読み込まれません。

**スキルが `Cannot find module` で失敗する**
`Cannot find module '.../_shared/cli.mjs'` なら、`skills/_shared/` がコピーされていません。スクリプト自体が見つからない場合は、プロジェクトルート以外で起動しているか、`~/.agents` に置いたのにパスを置き換えていません。

**テスト実行が終わらない**
`scripts.test` が監視モードになっています。Vitestなら `vitest run`、Jestなら `--watch` なしにしてください。

**サブエージェントが禁止したはずのファイルを触った**
「テストを触らない」「ファイルを変更しない」といった指示はプロンプトによる約束であり、100%の保証ではありません。Codexのカスタムエージェントは、親のサンドボックス設定を上書きできないためです。確実に止めたい場合は [SETUP.md](./SETUP.md) の「制約を機械的に強制したい場合」を参照してください。

**AGENTS.md の後半が無視される**
既定では32 KiBを超えた分は読み込まれません。短くするか、`config.toml` の `project_doc_max_bytes` を上げてください。

**サブエージェントが前提を知らない**
サブエージェントはまっさらな文脈から始まります。必要な前提は依頼文に明示するか、恒久的なものは `AGENTS.md` に書いてください。

---

## 知見を蓄積させる

`reviewer` と `librarian` は、調べて分かったことを `docs/agent-notes/<エージェント名>.md` に追記し、次の作業の最初に読み返します。gitにコミットすれば、マシンを変えても引き継がれます。

```bash
git add docs/agent-notes
```

作業の区切りで明示的に促すと定着が早くなります。

```
reviewer エージェントで、今回分かったプロジェクト固有のパターンをノートに残して
```

---

## アンインストール

プロジェクトに置いた場合の例です。自分で追加したエージェントやスキルは残ります。

```bash
rm .codex/agents/{librarian,implementer,test-author,test-runner,debugger,reviewer,documenter}.toml
rm -r .agents/skills/{_shared,dev-skills,code-review,security-check,perf-review,naming-review,test-gen,edge-case-finder,e2e-scenario,doc-gen,readme-update,changelog-writer,api-doc,refactor,type-strengthen,sql-optimize,deploy-checklist,rollback-guide,env-check,commit-msg,pr-description,task-breakdown}
```

`checklist.md` や `incidents.md` に書き足した内容も消えます。`.codex/rules/default.rules`、`AGENTS.md`、`docs/agent-notes/` は必要に応じて別途削除してください。

---

## ファイル構成

```
codex-agents-javascript/
├── README.md              このファイル（導入手順）
├── SETUP.md               設計意図と運用サイクル
├── AGENTS.md.template     プロジェクト規約のひな形
├── package.json           このリポジトリ自体のテスト用（コピー不要）
├── test/                  補助スクリプトのテスト（コピー不要）
├── .codex/
│   ├── rules/
│   │   └── default.rules  コマンド実行ルールのひな形
│   └── agents/
│       ├── librarian.toml     ライブラリ選定・API調査（コードは書かない）
│       ├── implementer.toml   実装（テストは触らない）
│       ├── test-author.toml   テスト作成（実装は触らない）
│       ├── test-runner.toml   テスト実行と要約（ファイルは変更しない）
│       ├── debugger.toml      原因究明と最小修正
│       ├── reviewer.toml      コードレビュー（ファイルは変更しない）
│       └── documenter.toml    JSDoc / README / CHANGELOG
└── .agents/
    └── skills/
        ├── _shared/           補助スクリプトの共通処理
        └── <スキル名>/        SKILL.md と scripts/（21個）
```

## この定義集を変更するとき

```bash
npm test               # 補助スクリプトのテスト
npm run audit:skills   # 版数・参照・説明文の整合性
```
