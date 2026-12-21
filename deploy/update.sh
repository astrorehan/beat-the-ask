#!/bin/bash
# Only the image changes automatically. Compose, Caddy and the resource
# budget stay under local administration. No GitHub or SSH key is needed.
set -euo pipefail
cd /opt/beat-the-ask
umask 077
exec 9>.update.lock
flock -n 9 || exit 0
repo=astrorehan/beat-the-ask
asset=shop-amd64.tar.gz
get() {
  curl --proto '=https' --fail --silent --show-error --location --connect-timeout 15 --max-time 300 "$@"
}
metadata=$(get "https://api.github.com/repos/$repo/releases/tags/shop-vps" |
  jq -er --arg name "$asset" '.assets[] | select(.name == $name and .state == "uploaded") | [.label, .digest] | @tsv')
read -r revision digest <<< "$metadata"
[[ "$revision" =~ ^[0-9a-f]{40}$ && "$digest" =~ ^sha256:[0-9a-f]{64}$ ]]
current=""
if [[ -f .env ]]; then
  current=$(sed -n 's/^BTA_REVISION=//p' .env)
  [[ "$current" =~ ^[0-9a-f]{40}$ ]]
  if [[ "$current" == "$revision" ]]; then exit 0; fi
fi

echo "Loading shop revision $revision"
archive=$(mktemp ./image.XXXXXXXX)
trap 'rm -f -- "$archive"' EXIT
get --max-filesize 400000000 -o "$archive" "https://github.com/$repo/releases/download/shop-vps/$asset"
echo "${digest#sha256:}  $archive" | sha256sum --check -
docker load -i "$archive"
image="beat-the-ask:$revision"
[[ "$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")" == "$revision" ]]
start() {
  BTA_REVISION="$1" docker compose up -d --no-build --wait --wait-timeout 75
}
if ! start "$revision"; then
  echo "Shop failed its health check. Restoring the previous revision." >&2
  if [[ -n "$current" ]]; then start "$current"; fi
  exit 1
fi
echo "BTA_REVISION=$revision" > .env.next
mv .env.next .env
# Keep the last good image for rollback. Leave other projects untouched.
if [[ -n "$current" ]]; then
  if [[ -f .previous ]]; then
    old=$(cat .previous)
    if [[ "$old" =~ ^[0-9a-f]{40}$ && "$old" != "$revision" && "$old" != "$current" ]]; then
      docker image rm "beat-the-ask:$old" || true
    fi
  fi
  echo "$current" > .previous
fi
