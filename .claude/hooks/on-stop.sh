#!/bin/bash
# Stop フック：Claude がターンを終える前に、PR前に通すべき確認（check 関数）を実行し、失敗したら作業に戻す。
# 指示はプロンプトに書いても、会話の圧縮で消えたり飛ばされたりする。必ず走らせたい確認はフックにする。
#
# - クラウドのセッションだけで動かす。フックはサンドボックスの外で動くので、手元ではテストが何にでも触れてしまうため。
# - 変更が無いとき（質問に答えただけのターンなど）と、前回成功したときから変わっていないときは実行しない。毎ターン走るので速さを保つため。
# - 同じセッションで3回続けて失敗したら、それ以上は止めない。通らない確認でセッションが終わらなくなるのを防ぐため。
#   そのぶん失敗したままのコードが通りうるので、マージ前にもう一度確認する（CIでも同じ確認が走る）。
#
# 終了コード：0 = 止まってよい。2 = 確認が失敗し、stderr を読んだ Claude が直しに戻る。
# 1 などはフック自体の故障と扱われ、Claude はそのまま止まってしまうので、確認の失敗には使わない。

[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

# セッションごとに状態を分ける（stdin の JSON の session_id）。
sid=$(cat | sed -n 's/.*"session_id" *: *"\([^"]*\)".*/\1/p')
state_dir="${TMPDIR:-/tmp}/claude-on-stop/${sid:-unknown}"
mkdir -p "$state_dir"

# origin/main から何も変わっていなければ確かめるものが無い。
base=$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD)
if [ -z "$(git status --porcelain)" ] && [ -z "$(git diff --name-only "$base" HEAD)" ]; then
  exit 0
fi

# 前回成功したときと同じ状態（HEAD・未コミットの差分）なら、もう一度は走らせない。
key=$( { git rev-parse HEAD; git status --porcelain; git diff HEAD; } | sha1sum | cut -c1-40)
[ "$(cat "$state_dir/passed" 2>/dev/null)" = "$key" ] && exit 0
# 3回失敗して諦めた状態から何も変わっていなければ、もう止めない（変われば数え直す）。
[ "$(cat "$state_dir/gave_up" 2>/dev/null)" = "$key" ] && exit 0

# 確認の中身は AGENTS.md「確認コマンド」と同じ。build と build-storybook は時間がかかるので CI に任せる。
check() {
  [ -d node_modules ] || npm ci || return 1
  local failed=() s
  for s in lint lint:scss typecheck test:wp-schema test:ssg; do
    printf "\n==> npm run %s\n" "$s"
    npm run -s "$s" || failed+=("$s")
  done
  [ ${#failed[@]} -eq 0 ] || { printf "\n失敗：%s\n" "${failed[*]}"; return 1; }
}

if check >&2; then
  echo "$key" > "$state_dir/passed"
  rm -f "$state_dir/failures"
  exit 0
fi

n=$(( $(cat "$state_dir/failures" 2>/dev/null || echo 0) + 1 ))
echo "$n" > "$state_dir/failures"
if [ "$n" -ge 3 ]; then
  rm -f "$state_dir/failures"
  echo "$key" > "$state_dir/gave_up"
  echo "確認が${n}回続けて失敗したため、フックはこれ以上止めない。失敗したことを報告に書く。" >&2
  exit 0
fi
# この echo は消さない。stdout が空で stderr に "no such file" があると、Claude Code はスクリプト自体が無いと判断するため。
echo "確認が失敗した（${n}/3）。上の出力を見て直してから終える。" >&2
exit 2
