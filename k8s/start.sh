#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
k() { kubectl --context docker-desktop -n lab4 "$@"; }
kubectl --context docker-desktop create namespace lab4 --dry-run=client -o yaml | kubectl --context docker-desktop apply -f -
if [[ -z "$(k get secret lab4-env --ignore-not-found -o name)" ]]; then
  for key in PG_PASS CACHE_PASS ACCESS_KEY REFRESH_KEY; do
    printf '%s=%s\n' "$key" "$(openssl rand -hex 32)"
  done | k create secret generic lab4-env --from-env-file=/dev/stdin
fi
k create configmap init-sql --from-file=../deploy/init.sql --dry-run=client -o yaml | k apply -f -
k create configmap check-script --from-file=../deploy/check.cjs --dry-run=client -o yaml | k apply -f -
arch=$(k get nodes -o jsonpath='{.items[0].status.nodeInfo.architecture}')
case "$arch" in
  arm64) tag=lab4 ;;
  amd64) tag=lab4-amd64 ;;
  *) exit 1 ;;
esac
deploy() { sed "s/:lab4$/:$tag/" "$1" | k apply -f -; }
k apply -f infra.yaml
k wait --for=condition=available deployment/postgres deployment/redis deployment/kafka --timeout=300s
deploy jobs.yaml
k wait --for=condition=complete job/topics job/account-migration job/transaction-migration --timeout=300s
deploy apps.yaml
k wait --for=condition=available deployment/account deployment/auth deployment/transaction --timeout=300s
deploy check.yaml
k wait --for=condition=complete job/check --timeout=180s
k logs job/check
k get pods
