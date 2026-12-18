import React, { useEffect, useState } from 'react';
import { Actor } from '@dfinity/agent';
import { Principal } from '@dfinity/principal';

const registryId = 'xmbkd-5qaaa-aaaal-as2iq-cai';
const storageId = '5pqgi-saaaa-aaaal-aaavq-cai';
const registryIDL = ({IDL}: any) => {
  const Binding = IDL.Record({owner: IDL.Principal, storageCanister: IDL.Principal, storageId: IDL.Text, typeVersion: IDL.Nat, revision: IDL.Nat, updatedAt: IDL.Int, status: IDL.Variant({pending: IDL.Null, active: IDL.Null, disabled: IDL.Null})});
  const Result = IDL.Variant({ok: Binding, err: IDL.Text});
  return IDL.Service({
    getBinding: IDL.Func([], [IDL.Opt(Binding)], ['query']),
    isBindingVerified: IDL.Func([], [IDL.Bool], ['query']),
    setPendingBinding: IDL.Func([IDL.Principal, IDL.Text, IDL.Nat, IDL.Nat], [Result], []),
    disableBinding: IDL.Func([IDL.Nat], [Result], [])
  });
};
const storageIDL = ({IDL}: any) => {
  // Candid record projection: only fields needed by this screen.
  const Instance = IDL.Record({key: IDL.Record({storageId: IDL.Text}), storageType: IDL.Text, typeVersion: IDL.Nat, name: IDL.Text});
  return IDL.Service({
    listStorageInstances: IDL.Func([], [IDL.Vec(Instance)], ['query']),
    createStorageInstance: IDL.Func([IDL.Text, IDL.Opt(IDL.Text)], [IDL.Variant({ok: Instance, err: IDL.Text})], []),
    attestMemoryStorage: IDL.Func([IDL.Principal, IDL.Text, IDL.Nat], [IDL.Bool], [])
  });
};

export default function MemoryPanel({agent, owner}: {agent: any; owner: string}) {
  const [data, setData] = useState<any>(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const actors = () => ({
    registry: Actor.createActor<any>(registryIDL, {agent, canisterId: registryId}),
    storage: Actor.createActor<any>(storageIDL, {agent, canisterId: storageId})
  });
  const checkIdentity = async () => {
    if (!agent || (await agent.getPrincipal()).toText() !== owner || owner === '2vxsx-fae') throw new Error('Sign in as the profile owner.');
  };
  useEffect(() => {
    let live = true;
    setData(null); setSelected('');
    (async () => {
      await checkIdentity();
      const {registry, storage} = actors();
      const [binding, verified, instances] = await Promise.all([registry.getBinding(), registry.isBindingVerified(), storage.listStorageInstances()]);
      if (binding[0] && binding[0].owner.toText() !== owner) throw new Error('Binding owner mismatch.');
      if (live) setData({binding: binding[0], verified, instances: instances.filter((i: any) => i.storageType === 'ice.memory' && i.typeVersion === 1n)});
    })().catch(e => {if (live) setError(String(e.message || e));});
    return () => {live = false;};
  }, [agent, owner, refresh]);
  async function run(action: 'create' | 'connect' | 'disconnect') {
    if (busy || !data) return;
    setBusy(true); setError('');
    try {
      await checkIdentity();
      const {registry, storage} = actors();
      if (action === 'create') {
        const result = await storage.createStorageInstance('Personal Memory', ['ice.memory']);
        if ('err' in result) throw new Error(result.err);
      } else if (action === 'disconnect') {
        const result = await registry.disableBinding(data.binding.revision);
        if ('err' in result) throw new Error(result.err);
      } else {
        if (!data.instances.some((i: any) => i.key.storageId === selected)) throw new Error('Select your Memory Storage.');
        const result = await registry.setPendingBinding(Principal.fromText(storageId), selected, 1n, data.binding?.revision ?? 0n);
        if ('err' in result) throw new Error(result.err);
        await checkIdentity();
        const ok = await storage.attestMemoryStorage(Principal.fromText(registryId), selected, result.ok.revision);
        if (!ok) throw new Error('Attestation not confirmed. Refresh and retry after checking provider trust.');
      }
    } catch (e: any) {setError(String(e.message || e));}
    finally {setBusy(false); setRefresh(n => n + 1);}
  }
  return <section className="ecosystem-panel profile-model-card">
    <span className="section-eyebrow">Private workspace</span>
    <h3>My Memory</h3>
    <p>Connect your owner-only IceStorage instance. No memory contents are loaded here.</p>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading storage connection…</p>}
    {data && <>
      <p>Registry status: <strong>{data.binding ? (data.verified && 'active' in data.binding.status ? 'Verified' : Object.keys(data.binding.status)[0] + ' (not verified)') : 'Unbound'}</strong></p>
      {data.binding && <p>Bound storage: {data.binding.storageId} · {data.binding.storageCanister.toText()}</p>}
      <label>Memory Storage <select value={selected} disabled={busy} onChange={e => setSelected(e.target.value)}>
        <option value="">Select storage</option>
        {data.instances.map((i: any) => <option key={i.key.storageId} value={i.key.storageId}>{i.name} ({i.key.storageId})</option>)}
      </select></label>
      <div className="character-nav">
        <button disabled={busy || data.instances.length > 0} onClick={() => void run('create')}>Create storage</button>
        <button disabled={busy || !selected || Boolean(data.verified)} onClick={() => void run('connect')}>Connect / verify</button>
        <button disabled={busy || !data.binding || 'disabled' in data.binding.status} onClick={() => {if (window.confirm('Disconnect storage? Existing agent grants will no longer apply. Stored objects are not deleted.')) void run('disconnect');}}>Disconnect</button>
      </div>
    </>}
    <button disabled={busy} onClick={() => {setError(''); setRefresh(n => n + 1);}}>Refresh</button>
    <p>Memory content and AI access are not enabled in this screen.</p>
  </section>;
}
