---
name: create-pr
description: このリポジトリ（katsun0921/katsumascore-front）のPRを作成または更新する。.github/pull_request_template.md を日本語で埋め、チェックボックスを変更内容に合わせ、patch / minor / major のラベルを1つ付ける。
---

# PRの作成・更新（katsumascore-front）

現在のブランチの変更から、`main` 向けのPRを作るか、既存のPRの本文を更新する。タイトル・本文・ラベルの決まりは `AGENTS.md`「GitHub運用」にある。ここには、このリポジトリで漏れやすい点だけを書く。

## 進め方

1. `git log origin/main..HEAD` と `git diff origin/main...HEAD` で、PRに入る変更をすべて把握する。最後のコミットだけで本文を書かない。
2. `.github/pull_request_template.md` を読み、テンプレートの見出しと順番のまま埋める。
3. 同じブランチに開いているPRがあれば新しく作らず、その本文を更新する。GitHubのMCPツールでも `gh` でもよい。
4. PRを作ったら、`patch`・`minor`・`major` のどれか1つのラベルを付ける。ラベルはマージ時の版の上げ方を決めるので、既存のPRを更新するときも付いているか確かめる。
5. PRのURLと、作成か更新かを報告する。

## 本文の埋め方

| 節 | 書くこと |
|---|---|
| 変更種別 | 実際の変更に当てはまる項目に `[x]` |
| 概要 | 何を、なぜ変えたか |
| コード変更サマリー | 変えたファイルと内容。実行した確認コマンド（`AGENTS.md`「確認コマンド」）と結果も書く。実行していないものは、実行済みと書かず理由を書く |
| レイヤー設計・スタイリング・Storybook・i18n・レンダリング方式の各チェック | 該当する変更があれば、実際に確かめた項目だけ `[x]`。該当する変更が無ければ、節の先頭に「※対象外（〇〇の変更なし）」と書いて `[x]` にする |
| スクリーンショット | UIの変更があれば Before / After。無ければ「UI変更なし」 |
| 関連 Issue | `Closes #xxx`。無ければ経緯を一言 |

## 漏れやすい点

- ページ・API・コンポーネント・lib関数・hooks・型・翻訳ファイルを追加・削除・移動したのに、`docs/FEATURE_LIST.md` を更新していないなら、PRを作る前に更新する。
- `docs/` を追加・削除・大幅に書き直したときは、Obsidian Vault の関連マップの更新が必要なことを本文に書く（Vaultはこのリポジトリの外にある）。
- OpenNext / Cloudflare Workers の障害対応なら、`docs/develop/opennext_pages_router_custom_404.md` に追記したかを確かめる。
