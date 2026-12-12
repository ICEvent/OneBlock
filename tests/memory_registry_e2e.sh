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
