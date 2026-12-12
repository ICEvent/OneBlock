#!/usr/bin/env bash
set -euo pipefail
call() { dfx --identity "$1" canister call memory_registry "$2" "${3:-()}"; }
dfx identity new memory-alice --storage-mode plaintext
dfx identity new memory-bob --storage-mode plaintext
CID="$(dfx canister id memory_registry)"
ARGS="(principal \"$CID\", \"ice-instance:1\", 1 : nat, 0 : nat)"
call anonymous setPendingBinding "$ARGS" | grep -q 'unauthenticated'
call anonymous getBinding | grep -q 'null'
call memory-alice setPendingBinding "$ARGS" | grep -q 'pending'
call memory-bob getBinding | grep -q 'null'
call memory-alice setPendingBinding "$ARGS" | grep -q 'revision conflict'
call memory-bob disableBinding '(1 : nat)' | grep -q 'not found'
call memory-bob setPendingBinding "$ARGS" | grep -q 'pending'
call memory-alice disableBinding '(1 : nat)' | grep -q 'disabled'
call memory-alice disableBinding '(1 : nat)' | grep -q 'revision conflict'
call memory-bob getBinding | grep -q 'pending'
dfx canister install memory_registry --mode upgrade
call memory-alice getBinding | grep -q 'disabled'
call memory-bob getBinding | grep -q 'pending'
call memory-alice setPendingBinding "(principal \"$CID\", \"ice-instance:2\", 1 : nat, 2 : nat)" | grep -q 'pending'
call memory-alice getBinding | grep -q 'ice-instance:2'
call memory-bob getBinding | grep -q 'ice-instance:1'
echo 'Memory registry isolation, revision and upgrade checks passed'

BOB="$(dfx --identity memory-bob identity get-principal)"
ALICE="$(dfx --identity memory-alice identity get-principal)"
EXPIRY="$(python3 -c 'import time; print(time.time_ns()+3600*10**9)')"
GARGS="(principal \"$BOB\", \"personal\", vec { variant { read } }, $EXPIRY : int, 10 : nat, 0 : nat)"
call anonymous registerGrant "$GARGS" | grep -q 'invalid identity'
call memory-alice registerGrant "$GARGS" | grep -q 'revoked = false'
call memory-alice registerGrant "$GARGS" | grep -q 'revision conflict'
call memory-bob getGrant "(principal \"$BOB\")" | grep -q 'null'
call memory-bob canAccessMemory "(principal \"$ALICE\", \"personal\", variant { read })" | grep -q 'false'
call memory-alice revokeGrant "(principal \"$BOB\", 1 : nat)" | grep -q 'revoked = true'
call memory-alice revokeGrant "(principal \"$BOB\", 1 : nat)" | grep -q 'revision conflict'
dfx canister install memory_registry --mode upgrade
call memory-alice getGrant "(principal \"$BOB\")" | grep -q 'revoked = true'
echo 'Pending grant isolation and revocation checks passed'
