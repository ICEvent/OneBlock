# SDK Memory recovery
Use connectMemoryObjects with a reviewed ICEStorage SDK build. Use uploadMemoryWithJournal with an explicit owner, storageId, canisterId and network. The validated bridge must match the first three fields. Network is a caller-supplied journal namespace, not independently attested by the bridge.

Persist the original encrypted bytes and request ID before upload. On failure, resume without supplying prepared bytes. The reference writer must durably and idempotently persist the returned reference before resolving. Never clear a journal merely because a remote upload returned success.

The current lock serializes identical resolved journal paths in one process only. Deploy with a single writer per journal and a private directory. Do not use shared filesystem aliases or multiple workers for the same journal. Cross-process locking, power-loss durability of directory entries, and actual process-crash integration testing remain open. Do not claim production-grade crash recovery yet.

Local verification:
```sh
node --test tests/memorySdkRecovery.test.mjs tests/memorySdkIceStorage.test.mjs
bash tests/memory-sdk-local.sh
```
The integration harness enables Memory only in a disposable local canister. It does not activate mainnet.
