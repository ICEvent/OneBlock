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
}
