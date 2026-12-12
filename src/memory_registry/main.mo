import Principal "mo:base/Principal";
import Text "mo:base/Text";
import Trie "mo:base/Trie";
import Time "mo:base/Time";

persistent actor {
 public type Binding = { owner : Principal; storageCanister : Principal; storageId : Text; typeVersion : Nat; revision : Nat; updatedAt : Int; status : { #pending; #disabled } };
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
 // No verified active binding exists in v0.1. Never authorize data access.
 public shared query func canAccessMemory(_owner : Principal, _namespace : Text, _operation : Operation) : async Bool { false };
}
