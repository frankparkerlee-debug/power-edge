#!/usr/bin/env bash
# Deploy an image tag to production.
#
#   bash deploy/scripts/deploy.sh <image-tag>          # deploy
#   bash deploy/scripts/deploy.sh <image-tag> --check  # show what would change, deploy nothing
#
# Refuses when the change would touch the app secret. CloudFormation
# regenerates that secret on any change to its definition, which replaces every
# real key with a placeholder and takes the site's database connection down
# (2026-11-23). See SECRET_TEMPLATE_KEYS in deploy/infra/lib/config.ts.
set -euo pipefail
TAG=${1:?usage: deploy.sh <image-tag> [--check]}
MODE=${2:-}
PROFILE=${AWS_PROFILE_NAME:-IdeaWorx}
STACK=LiftOffSoon-PowerEdge-Production
cd "$(dirname "$0")/../infra"
trap 'rm -rf cdk.out' EXIT

DIFF=$(npx cdk diff "$STACK" --context imageTag="$TAG" --context stages=production --profile "$PROFILE" 2>&1 || true)
if printf '%s\n' "$DIFF" | grep -q "AWS::SecretsManager::Secret"; then
  echo "REFUSED: this deploy would change the app secret and wipe its values." >&2
  printf '%s\n' "$DIFF" | grep "AWS::SecretsManager::Secret" >&2
  exit 1
fi
printf '%s\n' "$DIFF" | grep -E "^\[|no differences|Resources" || true
[ "$MODE" = "--check" ] && { echo "Check only. Nothing deployed."; exit 0; }

npx cdk deploy "$STACK" --context imageTag="$TAG" --context stages=production \
  --profile "$PROFILE" --require-approval never
