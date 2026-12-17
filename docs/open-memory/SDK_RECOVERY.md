# SDK Memory recovery
Use connectMemoryObjects with a reviewed ICEStorage SDK build. Use uploadMemoryWithJournal with an explicit owner, storageId, canisterId and network. The validated bridge must match the first three fields. Network is a caller-supplied journal namespace, not independently attested by the bridge.

Persist the original encrypted bytes and request ID before upload. On failure, resume without supplying prepared bytes. The reference writer must durably and idempotently persist the returned reference before resolving. Never clear a journal merely because a remote upload returned success.

The journal is published via a synced temporary file and an exclusive hard link, followed by directory fsync. Cooperating local processes acquire an exclusive .lock file beside the journal; parent directory aliases are resolved. Use a trusted private POSIX directory and a single journal per reference. After an abnormal exit, verify all writers have stopped before manually removing the stale .lock file. Preserve the intent and reference; retry recovery with the original request ID. Abandoned .tmp-* files may be removed only after all writers stop. Distributed filesystems and actual power-loss/process-crash testing are not supported or verified. Do not claim production-grade crash recovery yet.

Local verification:
```sh
node --test tests/memorySdkRecovery.test.mjs tests/memorySdkIceStorage.test.mjs
bash tests/memory-sdk-local.sh
```
The integration harness enables Memory only in a disposable local canister. It does not activate mainnet.
