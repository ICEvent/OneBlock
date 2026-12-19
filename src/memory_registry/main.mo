import Array "mo:base/Array";
import Blob "mo:base/Blob";
import Prim "mo:prim";
import Principal "mo:base/Principal";
import Text "mo:base/Text";
import Trie "mo:base/Trie";
import Time "mo:base/Time";

persistent actor {
 public type Binding = { owner : Principal; storageCanister : Principal; storageId : Text; typeVersion : Nat; revision : Nat; updatedAt : Int; status : { #pending; #disabled; #active } };
 public type Result = { #ok : Binding; #err : Text };
 var bindings : Trie.Trie<Principal, Binding> = Trie.empty();
 func key(p : Principal) : Trie.Key<Principal> { { key = p; hash = Principal.hash(p) } };
 func lookup(p : Principal) : ?Binding { Trie.get(bindings,key(p),Principal.equal) };
 public shared query ({caller}) func getBinding() : async ?Binding {
  if (Principal.isAnonymous(caller)) return null;
  lookup(caller)
 };
 public shared ({caller}) func setPendingBinding(storageCanister : Principal, storageId : Text, typeVersion : Nat, expectedRevision : Nat) : async Result {
  if (Principal.isAnonymous(caller)) return #err("unauthenticated");
  if (Principal.isAnonymous(storageCanister) or Text.size(storageId) == 0 or Text.size(storageId) > 128 or typeVersion == 0) return #err("invalid binding");
  let revision = switch (lookup(caller)) { case null 0; case (?b) b.revision };
  if (revision != expectedRevision) return #err("revision conflict");
  let b : Binding = { owner = caller; storageCanister; storageId; typeVersion; revision = revision + 1; updatedAt = Time.now(); status = #pending };
  bindings := Trie.put(bindings,key(caller),Principal.equal,b).0;
  #ok(b)
 };
 public shared ({caller}) func disableBinding(expectedRevision : Nat) : async Result {
  if (Principal.isAnonymous(caller)) return #err("unauthenticated");
  switch (lookup(caller)) {
   case null #err("not found");
   case (?old) {
    if (old.revision != expectedRevision) return #err("revision conflict");
    let b : Binding = { old with revision = old.revision + 1; updatedAt = Time.now(); status = #disabled };
    bindings := Trie.put(bindings,key(caller),Principal.equal,b).0;
    #ok(b)
   };
  }
 };

 // Controllers explicitly approve providers; no self-registration.
 var providerEpochs : Trie.Trie<Principal, Nat> = Trie.empty();
 var verifiedEpochs : Trie.Trie<Principal, Nat> = Trie.empty();
 func epoch(p : Principal) : Nat { switch (Trie.get(providerEpochs,key(p),Principal.equal)) { case null 0; case (?n) n } };
 var providers : Trie.Trie<Principal, Bool> = Trie.empty();
 public shared ({caller}) func setTrustedProvider(provider : Principal, enabled : Bool) : async Bool {
  if (not (Prim.isController(caller)) or Principal.isAnonymous(provider)) return false;
  if (trusted(provider) != enabled) {
   providerEpochs := Trie.put(providerEpochs,key(provider),Principal.equal,epoch(provider)+1).0;
  };
  providers := Trie.put(providers,key(provider),Principal.equal,enabled).0;
  true
 };
 func trusted(p : Principal) : Bool {
  switch (Trie.get(providers,key(p),Principal.equal)) { case (?true) true; case (_) false }
 };
 public shared ({caller}) func attestMemoryBinding(owner : Principal, storageId : Text, typeVersion : Nat, expectedRevision : Nat) : async Result {
  if (not trusted(caller)) return #err("untrusted provider");
  let old = switch (lookup(owner)) { case null return #err("not found"); case (?b) b };
  if (old.status != #pending or old.storageCanister != caller or old.storageId != storageId or old.typeVersion != typeVersion or old.revision != expectedRevision) return #err("binding mismatch");
  if (Time.now() > old.updatedAt + 600_000_000_000) return #err("binding expired");
  let next : Binding = { old with status = #active; revision = old.revision + 1; updatedAt = Time.now() };
  bindings := Trie.put(bindings,key(owner),Principal.equal,next).0;
  verifiedEpochs := Trie.put(verifiedEpochs,key(owner),Principal.equal,epoch(caller)).0;
  #ok(next)
 };
 func verified(owner : Principal) : Bool {
  switch (lookup(owner)) { case (?b) b.status == #active and trusted(b.storageCanister) and Trie.get(verifiedEpochs,key(owner),Principal.equal) == ?epoch(b.storageCanister); case null false }
 };
 public shared query ({caller}) func isBindingVerified() : async Bool { verified(caller) };
 // A personal locator is an owner declaration, not a trusted attestation.
 // Keep it separate from verified bindings and all gateway/grant eligibility.
 public type PersonalStorage = { owner : Principal; storageCanister : Principal; storageId : Text; typeVersion : Nat; revision : Nat; updatedAt : Int; enabled : Bool };
 public type PersonalResult = { #ok : PersonalStorage; #err : Text };
 var personalStorage : Trie.Trie<Principal, PersonalStorage> = Trie.empty();
 public shared query ({caller}) func getPersonalStorage() : async ?PersonalStorage {
  if (Principal.isAnonymous(caller)) return null;
  Trie.get(personalStorage,key(caller),Principal.equal)
 };
 public shared ({caller}) func setPersonalStorage(storageCanister : Principal, storageId : Text, typeVersion : Nat, expectedRevision : Nat) : async PersonalResult {
  if (Principal.isAnonymous(caller) or Principal.isAnonymous(storageCanister) or storageCanister == Principal.fromText("aaaaa-aa") or Text.size(storageId) == 0 or Text.size(storageId) > 128 or typeVersion != 1) return #err("invalid personal storage");
  let revision = switch (Trie.get(personalStorage,key(caller),Principal.equal)) { case null 0; case (?p) p.revision };
  if (revision != expectedRevision) return #err("revision conflict");
  let p : PersonalStorage = { owner = caller; storageCanister; storageId; typeVersion; revision = revision + 1; updatedAt = Time.now(); enabled = true };
  personalStorage := Trie.put(personalStorage,key(caller),Principal.equal,p).0;
  #ok(p)
 };
 public shared ({caller}) func disablePersonalStorage(expectedRevision : Nat) : async PersonalResult {
  if (Principal.isAnonymous(caller)) return #err("unauthenticated");
  switch (Trie.get(personalStorage,key(caller),Principal.equal)) {
   case null #err("not found");
   case (?p) {
    if (p.revision != expectedRevision) return #err("revision conflict");
    let next : PersonalStorage = { p with enabled = false; revision = p.revision + 1; updatedAt = Time.now() };
    personalStorage := Trie.put(personalStorage,key(caller),Principal.equal,next).0;
    #ok(next)
   }
  }
 };

 public type Operation = { #read; #search; #propose };
 public type Grant = { owner : Principal; grantee : Principal; namespace : Text; operations : [Operation]; expiresAt : Int; maxRecords : Nat; bindingRevision : Nat; revision : Nat; revoked : Bool };
 public type GrantResult = { #ok : Grant; #err : Text };
 var grants : Trie.Trie<Principal, Trie.Trie<Principal, Grant>> = Trie.empty();
 func ownerGrants(owner : Principal) : Trie.Trie<Principal, Grant> {
  switch (Trie.get(grants,key(owner),Principal.equal)) { case null Trie.empty(); case (?g) g }
 };
 func grantLookup(owner : Principal, grantee : Principal) : ?Grant { Trie.get(ownerGrants(owner),key(grantee),Principal.equal) };
 func saveGrant(g : Grant) {
  let inner = Trie.put(ownerGrants(g.owner),key(g.grantee),Principal.equal,g).0;
  grants := Trie.put(grants,key(g.owner),Principal.equal,inner).0;
 };
 public shared ({caller}) func registerGrant(grantee : Principal, namespace : Text, operations : [Operation], expiresAt : Int, maxRecords : Nat, expectedRevision : Nat) : async GrantResult {
  if (Principal.isAnonymous(caller) or Principal.isAnonymous(grantee) or caller == grantee) return #err("invalid identity");
  if (Text.size(namespace) == 0 or Text.size(namespace) > 128 or namespace == "*" or operations.size() == 0 or operations.size() > 3 or maxRecords == 0 or maxRecords > 100 or expiresAt <= Time.now() or expiresAt > Time.now() + 2_592_000_000_000_000) return #err("invalid scope");
  let binding = switch (lookup(caller)) { case null return #err("binding required"); case (?b) b };
  if (binding.status == #disabled) return #err("binding disabled");
  let revision = switch (grantLookup(caller,grantee)) { case null 0; case (?g) g.revision };
  if (revision != expectedRevision) return #err("revision conflict");
  let g : Grant = { owner = caller; grantee; namespace; operations; expiresAt; maxRecords; bindingRevision = binding.revision; revision = revision + 1; revoked = false };
  saveGrant(g); #ok(g)
 };
 public shared query ({caller}) func getGrant(grantee : Principal) : async ?Grant {
  if (Principal.isAnonymous(caller)) return null;
  grantLookup(caller,grantee)
 };
 public shared ({caller}) func revokeGrant(grantee : Principal, expectedRevision : Nat) : async GrantResult {
  if (Principal.isAnonymous(caller)) return #err("unauthenticated");
  switch (grantLookup(caller,grantee)) {
   case null #err("not found");
   case (?g) {
    if (g.revision != expectedRevision or g.revoked) return #err("revision conflict");
    let next : Grant = { g with revoked = true; revision = g.revision + 1 };
    saveGrant(next); #ok(next)
   }
  }
 };
 // Eligibility only: does not release ciphertext, keys or plaintext.
 func eligible(caller : Principal, owner : Principal, namespace : Text, operation : Operation, requestedRecords : Nat) : Bool {
  if (Principal.isAnonymous(caller) or not verified(owner) or requestedRecords == 0) return false;
  let binding = switch (lookup(owner)) { case null return false; case (?b) b };
  let g = switch (grantLookup(owner,caller)) { case null return false; case (?value) value };
  if (g.revoked or g.expiresAt <= Time.now() or g.bindingRevision != binding.revision or g.namespace != namespace or requestedRecords > g.maxRecords) return false;
  for (op in g.operations.vals()) { if (op == operation) return true };
  false
 };
 public shared query ({caller}) func checkGrantEligibility(owner : Principal, namespace : Text, operation : Operation, requestedRecords : Nat) : async Bool {
  eligible(caller,owner,namespace,operation,requestedRecords)
 };
 // Owner explicitly selects a gateway for the current verified binding revision.
 var gateways : Trie.Trie<Principal, { gateway : Principal; bindingRevision : Nat }> = Trie.empty();
 public shared ({caller}) func setMemoryGateway(gateway : ?Principal, expectedRevision : Nat) : async Bool {
  if (Principal.isAnonymous(caller)) return false;
  let binding = switch (lookup(caller)) { case null return false; case (?b) b };
  if (binding.revision != expectedRevision) return false;
  switch (gateway) {
   case null { gateways := Trie.remove(gateways,key(caller),Principal.equal).0; true };
   case (?p) {
    if (Principal.isAnonymous(p) or not verified(caller)) return false;
    gateways := Trie.put(gateways,key(caller),Principal.equal,{gateway=p;bindingRevision=binding.revision}).0;
    true
   }
  }
 };
 public shared ({caller}) func checkGatewayGrant(owner : Principal, agent : Principal, namespace : Text, operation : Operation, requestedRecords : Nat) : async Bool {
  let g = switch (Trie.get(gateways,key(owner),Principal.equal)) { case null return false; case (?v) v };
  let b = switch (lookup(owner)) { case null return false; case (?v) v };
  if (g.gateway != caller or g.bindingRevision != b.revision) return false;
  eligible(agent,owner,namespace,operation,requestedRecords)
 };
 // Self-enrolled raw Ed25519 public keys; null revokes.
 var agentKeys : Trie.Trie<Principal, Blob> = Trie.empty();
 public shared ({caller}) func setAgentKey(value : ?Blob) : async Bool {
  if (Principal.isAnonymous(caller)) return false;
  switch (value) {
   case null { agentKeys := Trie.remove(agentKeys,key(caller),Principal.equal).0; true };
   case (?v) {
    if (v.size() != 32) return false;
    agentKeys := Trie.put(agentKeys,key(caller),Principal.equal,v).0; true
   }
  }
 };
 public shared func getAgentKey(agent : Principal) : async ?Blob {
  Trie.get(agentKeys,key(agent),Principal.equal)
 };
 // Final authorization checks the enrolled key and both grants in one update.
 public shared ({caller}) func checkGatewayDelivery(owner : Principal, agent : Principal, namespace : Text, operation : Operation, requestedRecords : Nat, expectedKey : Blob) : async Bool {
  let g = switch (Trie.get(gateways,key(owner),Principal.equal)) { case null return false; case (?v) v };
  let b = switch (lookup(owner)) { case null return false; case (?v) v };
  if (g.gateway != caller or g.bindingRevision != b.revision or expectedKey.size() != 32) return false;
  if (Trie.get(agentKeys,key(agent),Principal.equal) != ?expectedKey) return false;
  eligible(agent,owner,namespace,operation,requestedRecords)
 };
 // Bounded replay window per agent, shared across gateway instances.
 var nonces : Trie.Trie<Principal, [(Blob, Int)]> = Trie.empty();
 public shared ({caller}) func consumeGatewayNonce(owner : Principal, agent : Principal, namespace : Text, operation : Operation, requestedRecords : Nat, expectedKey : Blob, nonce : Blob, expiresAt : Int) : async Bool {
  let g = switch (Trie.get(gateways,key(owner),Principal.equal)) { case null return false; case (?v) v };
  let b = switch (lookup(owner)) { case null return false; case (?v) v };
  if (g.gateway != caller or g.bindingRevision != b.revision or not eligible(agent,owner,namespace,operation,requestedRecords)) return false;
  if (Trie.get(agentKeys,key(agent),Principal.equal) != ?expectedKey or nonce.size() != 32) return false;
  let now = Time.now();
  if (expiresAt <= now or expiresAt > now + 121_000_000_000) return false;
  let old = switch (Trie.get(nonces,key(agent),Principal.equal)) { case null []; case (?v) v };
  let live = Array.filter<(Blob, Int)>(old,func(v) { v.1 > now });
  for (v in live.vals()) { if (v.0 == nonce) return false };
  if (live.size() >= 256) return false;
  nonces := Trie.put(nonces,key(agent),Principal.equal,Array.append(live,[(nonce,expiresAt)])).0;
  true
 };
 // Verified ownership does not authorize data access. Keep closed until enforcement exists.
 public shared query func canAccessMemory(_owner : Principal, _namespace : Text, _operation : Operation) : async Bool { false };
}
