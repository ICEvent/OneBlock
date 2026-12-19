import React, { useEffect, useState } from 'react';
import { Actor } from '@dfinity/agent';
import { Principal } from '@dfinity/principal';
import MemoryRecovery from './MemoryRecovery';

const registryId = 'xmbkd-5qaaa-aaaal-as2iq-cai';
const defaultProvider = '5pqgi-saaaa-aaaal-aaavq-cai';
const registryIDL = ({IDL}: any) => {
  const Binding = IDL.Record({owner: IDL.Principal, storageCanister: IDL.Principal, storageId: IDL.Text, typeVersion: IDL.Nat, revision: IDL.Nat, updatedAt: IDL.Int, status: IDL.Variant({pending: IDL.Null, active: IDL.Null, disabled: IDL.Null})});
  const Result = IDL.Variant({ok: Binding, err: IDL.Text});
  const Personal = IDL.Record({owner: IDL.Principal, storageCanister: IDL.Principal, storageId: IDL.Text, typeVersion: IDL.Nat, revision: IDL.Nat, updatedAt: IDL.Int, enabled: IDL.Bool});
  const PersonalResult = IDL.Variant({ok: Personal, err: IDL.Text});
  return IDL.Service({
    getPersonalStorage: IDL.Func([], [IDL.Opt(Personal)], ['query']),
    setPersonalStorage: IDL.Func([IDL.Principal, IDL.Text, IDL.Nat, IDL.Nat], [PersonalResult], []),
    disablePersonalStorage: IDL.Func([IDL.Nat], [PersonalResult], []),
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
  const [provider, setProvider] = useState(defaultProvider);
  const [custom, setCustom] = useState('');
  const [instances, setInstances] = useState<any[]>([]);
  const [loadedProvider, setLoadedProvider] = useState('');
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const registry = () => Actor.createActor<any>(registryIDL, {agent, canisterId: registryId});
  const storage = (id: string) => Actor.createActor<any>(storageIDL, {agent, canisterId: id});
  const checkIdentity = async () => {
    if (!agent || (await agent.getPrincipal()).toText() !== owner || owner === '2vxsx-fae') throw new Error('Sign in as the owner.');
  };
  const canonicalProvider = () => {
    const id = Principal.fromText(provider === 'custom' ? custom.trim() : provider);
    if (id.isAnonymous() || id.toText() === 'aaaaa-aa' || id.toText() === registryId) throw new Error('Invalid storage canister.');
    return id.toText();
  };
  useEffect(() => {
    let live = true;
    setData(null); setInstances([]); setLoadedProvider(''); setSelected('');
    (async () => {
      await checkIdentity();
      const actor = registry();
      const [binding, verified, personal] = await Promise.all([actor.getBinding(), actor.isBindingVerified(), actor.getPersonalStorage()]);
      if (personal[0] && personal[0].owner.toText() !== owner) throw new Error('Personal storage owner mismatch.');
      if (binding[0] && binding[0].owner.toText() !== owner) throw new Error('Binding owner mismatch.');
      if (live) setData({binding: binding[0], verified, personal: personal[0]});
    })().catch(e => {if (live) setError(String(e.message || e));});
    return () => {live = false;};
  }, [agent, owner, refresh]);
  const clearSelection = () => {setInstances([]); setLoadedProvider(''); setSelected(''); setError('');};
  async function run(action: 'load' | 'create' | 'connect' | 'disconnect' | 'savePersonal' | 'disablePersonal') {
    if (busy || !data) return;
    setBusy(true); setError('');
    let reloadBinding = false;
    try {
      await checkIdentity();
      const reg = registry();
      if (action === 'disablePersonal') {
        reloadBinding = true;
        const result = await reg.disablePersonalStorage(data.personal.revision);
        if ('err' in result) throw new Error(result.err);
        return;
      }
      if (action === 'disconnect') {
        reloadBinding = true;
        const result = await reg.disableBinding(data.binding.revision);
        if ('err' in result) throw new Error(result.err);
        return;
      }
      const id = canonicalProvider();
      const actor = storage(id);
      if (action === 'load' || action === 'create') {
        clearSelection();
        if (action === 'create') {
          const result = await actor.createStorageInstance('Personal Memory', ['ice.memory']);
          if ('err' in result) throw new Error(result.err);
        }
        await checkIdentity();
        const list = await actor.listStorageInstances();
        setInstances(list.filter((i: any) => i.storageType === 'ice.memory' && i.typeVersion === 1n));
        setLoadedProvider(id);
        return;
      }
      if (loadedProvider !== id || !instances.some(i => i.key.storageId === selected)) throw new Error('Load and select your Memory Storage first.');
      if (action === 'savePersonal') {
        if (data.personal?.enabled && (data.personal.storageCanister.toText() !== id || data.personal.storageId !== selected) && !window.confirm('Replace your personal storage locator? No data will be moved or deleted.')) return;
        await checkIdentity();
        reloadBinding = true;
        const result = await reg.setPersonalStorage(Principal.fromText(id), selected, 1n, data.personal?.revision ?? 0n);
        if ('err' in result) throw new Error(result.err);
        return;
      }
      if (data.binding && !('disabled' in data.binding.status) && (data.binding.storageCanister.toText() !== id || data.binding.storageId !== selected)) {
        if (!window.confirm('Replace the current binding? Existing grants will stop applying. No stored data will be moved or deleted.')) return;
      }
      if (data.verified && data.binding?.storageCanister.toText() === id && data.binding?.storageId === selected) return;
      await checkIdentity();
      reloadBinding = true;
      const result = await reg.setPendingBinding(Principal.fromText(id), selected, 1n, data.binding?.revision ?? 0n);
      if ('err' in result) throw new Error(result.err);
      await checkIdentity();
      const ok = await actor.attestMemoryStorage(Principal.fromText(registryId), selected, result.ok.revision);
      if (!ok) throw new Error('Attestation not confirmed. The registry controller must approve this provider. Refresh and retry.');
    } catch (e: any) {setError(String(e.message || e));}
    finally {setBusy(false); if (reloadBinding) setRefresh(n => n + 1);}
  }
  return <><section className="ecosystem-panel profile-model-card">
    <span className="section-eyebrow">Private workspace</span>
    <h3>My Memory</h3>
    <p>Choose your own compatible storage provider. No memory contents or keys are sent by this screen.</p>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading storage connection…</p>}
    {data && <>
      <p>Personal storage: <strong>{data.personal?.enabled ? 'Saved (owner declared, not verified)' : 'Not configured'}</strong></p>
      {data.personal && <p>{data.personal.storageCanister.toText()} · {data.personal.storageId}</p>}
      {data.personal?.enabled && <>
        <button disabled={busy} onClick={() => {const id = data.personal.storageCanister.toText(); setProvider(id === defaultProvider ? defaultProvider : 'custom'); setCustom(id); clearSelection();}}>Use personal provider</button>
        <button disabled={busy} onClick={() => {if (window.confirm('Disable personal locator? Stored objects and the separate verified binding are unchanged.')) void run('disablePersonal');}}>Disable personal storage</button>
      </>}
      <p>Registry status: <strong>{data.binding ? (data.verified && 'active' in data.binding.status ? 'Verified' : Object.keys(data.binding.status)[0] + ' (not verified)') : 'Unbound'}</strong></p>
      {data.binding && <p>Bound storage: {data.binding.storageId} · {data.binding.storageCanister.toText()}</p>}
      <label>Storage provider <select value={provider} disabled={busy} onChange={e => {setProvider(e.target.value); clearSelection();}}>
        <option value={defaultProvider}>IceStorage (default)</option>
        <option value="custom">Custom storage canister</option>
      </select></label>
      {provider === 'custom' && <>
        <label>Storage Canister ID <input value={custom} disabled={busy} onChange={e => {setCustom(e.target.value); clearSelection();}} placeholder="xxxxx-xxxxx-xxxxx-cai" /></label>
        <p>Use a compatible ice.memory v1 provider. Loading sends an authenticated request to this canister. Registry controller approval is required for verification.</p>
      </>}
      {data.binding && <button disabled={busy} onClick={() => {const id = data.binding.storageCanister.toText(); setProvider(id === defaultProvider ? defaultProvider : 'custom'); setCustom(id); clearSelection();}}>Use bound provider</button>}
      <button disabled={busy} onClick={() => void run('load')}>Load storage instances</button>
      {loadedProvider && <>
        <label>Memory Storage <select value={selected} disabled={busy} onChange={e => setSelected(e.target.value)}>
          <option value="">Select storage</option>
          {instances.map(i => <option key={i.key.storageId} value={i.key.storageId}>{i.name} ({i.key.storageId})</option>)}
        </select></label>
        <button disabled={busy || instances.length > 0} onClick={() => void run('create')}>Create storage</button>
        <button disabled={busy || !selected} onClick={() => void run('savePersonal')}>Save as personal storage</button>
        <p>Personal storage does not require provider approval. Verification is separate and required for trusted agent access.</p>
        <button disabled={busy || !selected || (data.verified && data.binding?.storageCanister.toText() === loadedProvider && data.binding?.storageId === selected)} onClick={() => void run('connect')}>Connect / verify</button>
      </>}
      <button disabled={busy || !data.binding || 'disabled' in data.binding.status} onClick={() => {if (window.confirm('Disconnect storage? Existing grants will stop applying. Stored objects are not deleted.')) void run('disconnect');}}>Disconnect</button>
    </>}
    <button disabled={busy} onClick={() => {setError(''); setRefresh(n => n + 1);}}>Refresh</button>
    <p>Memory content and AI access are not enabled in this screen.</p>
  </section><MemoryRecovery key={owner + ':' + (data?.personal?.revision ?? 'none')} agent={agent} owner={owner} personal={data?.personal}/></>;
}
