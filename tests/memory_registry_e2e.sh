#!/usr/bin/env bash
set -euo pipefail
call() { dfx --identity "$1" canister call memory_registry "$2" "${3:-()}"; }
dfx identity new memory-alice --storage-mode plaintext
dfx identity new memory-bob --storage-mode plaintext
CID="$(dfx canister id memory_registry)"
ARGS="(principal \"$CID\", \"ice-instance:1\", 1 : nat, 0 : nat)"
call anonymous setPendingBinding "$ARGS" | grep 'unauthenticated' >/dev/null
call anonymous getBinding | grep 'null' >/dev/null
call memory-alice setPendingBinding "$ARGS" | grep 'pending' >/dev/null
call memory-bob getBinding | grep 'null' >/dev/null
call memory-alice setPendingBinding "$ARGS" | grep 'revision conflict' >/dev/null
call memory-bob disableBinding '(1 : nat)' | grep 'not found' >/dev/null
call memory-bob setPendingBinding "$ARGS" | grep 'pending' >/dev/null
call memory-alice disableBinding '(1 : nat)' | grep 'disabled' >/dev/null
call memory-alice disableBinding '(1 : nat)' | grep 'revision conflict' >/dev/null
call memory-bob getBinding | grep 'pending' >/dev/null
dfx canister install memory_registry --mode upgrade
call memory-alice getBinding | grep 'disabled' >/dev/null
call memory-bob getBinding | grep 'pending' >/dev/null
call memory-alice setPendingBinding "(principal \"$CID\", \"ice-instance:2\", 1 : nat, 2 : nat)" | grep 'pending' >/dev/null
call memory-alice getBinding | grep 'ice-instance:2' >/dev/null
call memory-bob getBinding | grep 'ice-instance:1' >/dev/null
echo 'Memory registry isolation, revision and upgrade checks passed'

BOB="$(dfx --identity memory-bob identity get-principal)"
ALICE="$(dfx --identity memory-alice identity get-principal)"
EXPIRY="$(python3 -c 'import time; print(time.time_ns()+3600*10**9)')"
GARGS="(principal \"$BOB\", \"personal\", vec { variant { read } }, $EXPIRY : int, 10 : nat, 0 : nat)"
call anonymous registerGrant "$GARGS" | grep 'invalid identity' >/dev/null
call memory-alice registerGrant "$GARGS" | grep 'revoked = false' >/dev/null
call memory-alice registerGrant "$GARGS" | grep 'revision conflict' >/dev/null
call memory-bob getGrant "(principal \"$BOB\")" | grep 'null' >/dev/null
call memory-bob canAccessMemory "(principal \"$ALICE\", \"personal\", variant { read })" | grep 'false' >/dev/null
call memory-alice revokeGrant "(principal \"$BOB\", 1 : nat)" | grep 'revoked = true' >/dev/null
call memory-alice revokeGrant "(principal \"$BOB\", 1 : nat)" | grep 'revision conflict' >/dev/null
dfx canister install memory_registry --mode upgrade
call memory-alice getGrant "(principal \"$BOB\")" | grep 'revoked = true' >/dev/null
echo 'Pending grant isolation and revocation checks passed'

# Personal declarations are private, independent of trusted bindings and grants.
PARGS="(principal \"$CID\", \"personal-bucket\", 1 : nat, 0 : nat)"
call anonymous setPersonalStorage "$PARGS" | grep 'invalid personal storage' >/dev/null
call anonymous getPersonalStorage | grep 'null' >/dev/null
call memory-alice setPersonalStorage "$PARGS" | grep 'enabled = true' >/dev/null
call memory-bob getPersonalStorage | grep 'null' >/dev/null
call memory-alice setPersonalStorage "$PARGS" | grep 'revision conflict' >/dev/null
call memory-alice isBindingVerified | grep 'false' >/dev/null
call memory-alice getBinding | grep 'ice-instance:2' >/dev/null
call memory-bob checkGrantEligibility "(principal \"$ALICE\", \"personal\", variant { read }, 1 : nat)" | grep 'false' >/dev/null
call memory-bob disablePersonalStorage '(1 : nat)' | grep 'not found' >/dev/null
dfx canister install memory_registry --mode upgrade
call memory-alice getPersonalStorage | grep 'personal-bucket' >/dev/null
call memory-alice disablePersonalStorage '(1 : nat)' | grep 'enabled = false' >/dev/null
call memory-alice disablePersonalStorage '(1 : nat)' | grep 'revision conflict' >/dev/null
call memory-alice getBinding | grep 'ice-instance:2' >/dev/null
echo 'Personal storage isolation, revision, upgrade and grant separation checks passed'
