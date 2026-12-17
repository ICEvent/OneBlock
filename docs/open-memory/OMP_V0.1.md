# Open Memory Protocol 0.1 (draft)
Memory belongs to the user. Implementations MUST support portable JSON, independent storage and explicit authorization. Memory is private by default and is not an executable instruction or a public claim.
## Objects
Memory atoms have stable IDs, owner, namespace, kind, subject, content, provenance, revision and lifecycle. Collections and relations reference IDs. Source assertions distinguish self-reported, observed, inferred and attested data. Source authentication does not establish truth.
## Operations
discover, search, get, context, propose, review, export, import, forget, grant.create, grant.revoke, audit.list. These are semantic operations, not yet wire endpoints. Consumers may propose changes; owner policy decides acceptance. Every read and proposal must enforce owner, audience, namespace, operation, expiry and revocation. Deny by default. Context must filter before retrieval and include provenance. No implicit delegation.
## Lifecycle
Use optimistic revision checks; preserve conflicting proposals rather than silently overwriting. Forget removes controlled records, indexes, derived views and backups according to retention policy; maintain a private suppression marker to prevent reimport. Revocation cannot erase third-party copies.
## Portability
Export a versioned manifest, atoms, source references, collections and relations. Never export active grants, credentials or encryption keys by default. Import is staged, validated and owner-reviewed. GPT summaries are unverified sources, not authoritative facts.
## Security
Encrypt private content and indexes before remote storage. Keys remain in user-trusted execution environments. ICP is a control plane, not a confidentiality guarantee. No private plaintext or deterministic low-entropy hashes on public chains. Key recovery, device sync and transport authentication are implementation gates, not solved by this draft.
