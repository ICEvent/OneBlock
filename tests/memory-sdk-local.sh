#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="$(cd "${ICESTORAGE_ROOT:-$ROOT/../icestorage}" && pwd)"
WORK="$(mktemp -d)"
cleanup(){ (cd "$WORK" && dfx stop >/dev/null 2>&1) || true; rm -rf "$WORK"; }
trap cleanup EXIT
test "$(git -C "$SOURCE" rev-parse HEAD)" = b726cb7d9bf17ac2917da45c035ecb4783755b07
cp -r "$SOURCE/src" "$WORK/src"
mkdir -p "$WORK/sdk/typescript"
cp "$SOURCE/sdk/typescript/"*.ts "$SOURCE/sdk/typescript/package.json" "$SOURCE/sdk/typescript/tsconfig.json" "$WORK/sdk/typescript/"
POLICY="$WORK/src/backend/MemoryStoragePolicy.mo"
grep -F 'public let dataPlaneEnabled = false;' "$POLICY" >/dev/null
sed -i 's/public let dataPlaneEnabled = false;/public let dataPlaneEnabled = true;/' "$POLICY"
cat > "$WORK/dfx.json" <<'JSON'
{"canisters":{"backend":{"type":"motoko","main":"src/backend/Container.mo","args":"--enhanced-orthogonal-persistence","declarations":{"output":"src/declarations/backend","bindings":["js","ts","did"]}}},"networks":{"local":{"bind":"127.0.0.1:8511","type":"ephemeral"}}}
JSON
cd "$WORK"
dfx start --background --clean
dfx deploy backend
dfx generate backend
# Generated JS declarations use ESM.
printf '{"type":"module"}\n' > "$WORK/src/declarations/backend/package.json"
dfx canister deposit-cycles 5000000000000 backend
OWNER="$(node "$ROOT/tests/memory-sdk-local.integration.mjs" --principal)"
dfx canister call backend setUploaders "(principal \"$OWNER\", 100)"
dfx canister call backend provisionStorageBytes "(principal \"$OWNER\", 104857600)"
export SDK_LOCAL_CANISTER_ID="$(dfx canister id backend)"
export ICESTORAGE_ROOT="$WORK"
cd "$WORK/sdk/typescript"
npm install --package-lock=false
npm run build
# Generated Candid imports resolve dependencies from the disposable root.
ln -s "$WORK/sdk/typescript/node_modules" "$WORK/node_modules"
cd "$ROOT"
node tests/memory-sdk-local.integration.mjs

node tests/memory-cli-local.integration.mjs
