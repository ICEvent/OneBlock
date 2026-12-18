//@ts-nocheck
import React, { useEffect, useState } from "react";
import { Principal } from "@dfinity/principal";
import { Link as NavLink, useParams } from "react-router-dom";
import { Profile } from "../api/profile/service.did.d";
import type { PeerReview, ProfileClaim } from "../api/profile/service.did.d";
import type { Block } from "../types/block";
import { useGlobalContext, useOneblock } from "../components/Store";
import Navbar from "../components/Navbar";
import ProfileLayout from "../layouts/ProfileLayout";
import ProfileSidebar from "../components/ProfileSidebar";
import ScoresOIP from "../components/ScoresOIP";
import TrustReputation from "../components/TrustReputation";
import ProfileProvenance from "../components/ProfileProvenance";
import MemoryPanel from "../components/MemoryPanel";
import "../styles/Profile.css";
import "../styles/PageShell.css";

function blockDate(timestamp: bigint) {
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      .format(new Date(Number(timestamp / 1_000_000n)));
  } catch {
    return '';
  }
}

async function collectPaged<T>(
  fetchPage: (cursor: bigint, pageSize: bigint) => Promise<{ items: T[]; next_cursor: [] | [bigint] }>,
) {
  const items: T[] = [];
  let cursor = 0n;
  while (true) {
    const result = await fetchPage(cursor, 50n);
    items.push(...result.items);
    const [nextCursor] = result.next_cursor;
    if (nextCursor === undefined) break;
    if (nextCursor <= cursor) {
      throw new Error('Provenance pagination cursor did not advance');
    }
    cursor = nextCursor;
  }
  return items;
}

const ProfilePage = () => {
  const oneblock = useOneblock();
  const { state: { agent, isAuthed, principal } } = useGlobalContext();
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [scores, setScores] = useState<any | null>(null);
  const [latestUpdate, setLatestUpdate] = useState<Block | null>(null);
  const [claims, setClaims] = useState<ProfileClaim[]>([]);
  const [reviews, setReviews] = useState<PeerReview[]>([]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setTab("Overview");
      setProfile(null);
      setScores(null);
      setLatestUpdate(null);
      setClaims([]);
      setReviews([]);

      try {
        if (!id) return;
        let isPrincipal = false;
        try {
          isPrincipal = Principal.fromText(id).toText() === id;
        } catch {
          // A legacy profile ID is not required to be a Principal.
        }
        const [profileData] = isPrincipal
          ? await oneblock.getProfileByPrincipal(id)
          : await oneblock.getProfile(id);
        if (!active || !profileData) return;

        const nextProfile = {
          id: profileData.id,
          name: profileData.name,
          bio: profileData.bio,
          pfp: profileData.pfp,
          links: profileData.links,
          owner: profileData.owner,
        } as Profile;
        setProfile(nextProfile);

        const ownerText = profileData.owner && typeof profileData.owner === 'object' && profileData.owner.toText
          ? profileData.owner.toText()
          : profileData.owner ? String(profileData.owner) : '';

        const [scoreResult, blockResult, claimResult, reviewResult] = await Promise.all([
          ownerText ? oneblock.getScores(ownerText).catch(() => []) : Promise.resolve([]),
          oneblock.listBlocks(profileData.id).catch(() => []),
          collectPaged<ProfileClaim>((cursor, pageSize) =>
            oneblock.listProfileClaimsPage(profileData.id, cursor, pageSize)
          ).catch(() => oneblock.listProfileClaims(profileData.id).catch(() => [])),
          collectPaged<PeerReview>((cursor, pageSize) =>
            oneblock.listPeerReviewsPage(profileData.id, cursor, pageSize)
          ).catch(() => oneblock.listPeerReviews(profileData.id).catch(() => [])),
        ]);
        if (!active) return;

        const [scoreData] = scoreResult;
        if (scoreData) setScores(scoreData);
        setClaims(claimResult);
        setReviews(reviewResult);

        const newestPublicNarrative = [...blockResult]
          .filter((block: Block) => 'global' in block.visibility && Boolean(block.narrative?.[0]?.trim()))
          .sort((a: Block, b: Block) => a.created_at === b.created_at ? 0 : a.created_at > b.created_at ? -1 : 1)[0] ?? null;
        setLatestUpdate(newestPublicNarrative);
      } catch (error) {
        console.error('Error loading profile', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => { active = false; };
  }, [id, oneblock]);

  const ProfilePlaceholder = () => (
    <div className="profile-loading ecosystem-panel" aria-busy="true">
      <div className="profile-avatar"><div className="placeholder-avatar animate-pulse" /></div>
      <div className="profile-info">
        <div className="placeholder-text animate-pulse" />
        <div className="placeholder-bio animate-pulse" />
      </div>
    </div>
  );

  const ProfileNotFound = () => (
    <div className="profile-not-found ecosystem-panel">
      <span className="material-icons" aria-hidden="true">person_off</span>
      <h2>Profile not found</h2>
      <p>This profile does not exist or is no longer available.</p>
      <NavLink to="/">Return home</NavLink>
    </div>
  );

  const ownerText = profile?.owner && typeof profile.owner === 'object' && profile.owner.toText
    ? profile.owner.toText()
    : profile?.owner ? String(profile.owner) : '';
  const isOwnProfile = Boolean(isAuthed && principal && ownerText && principal.toText() === ownerText);

  return (
    <>
      <Navbar />
      <div className="page-with-navbar profile-page-shell">
        {loading ? (
          <ProfilePlaceholder />
        ) : !profile ? (
          <ProfileNotFound />
        ) : (
          <ProfileLayout
            sidebar={<ProfileSidebar profile={profile} tags={[]} />}
            main={
              <div className="profile-main-stack">
                <section className="profile-context-banner ecosystem-hero">
                  <div>
                    <span className="section-eyebrow">Character dossier</span>
                    <h2>{profile.name}</h2>
                    <p>
                      Your identity, experiences and evidence-backed reputation.
                    </p>
                  </div>
                  <div className="profile-context-badge">Character profile</div>
                </section>

                <nav className="character-nav" aria-label="Character sections">
                  {[["Overview","person"], ["Journal","auto_stories"], ["Evidence","workspace_premium"], ["Reputation","shield"], ...(isOwnProfile ? [["Memory","psychology"]] : [])].map(([item, icon]) => (
                    <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}><span className="material-icons" aria-hidden="true">{icon}</span>{item}</button>
                  ))}
                </nav>
                {tab === "Memory" && isOwnProfile && agent && <MemoryPanel key={ownerText} agent={agent} owner={ownerText} />}
                {tab === "Overview" && <section className="character-stats ecosystem-panel">
                  <div><span className="material-icons" aria-hidden="true">workspace_premium</span><span>Profile claims</span><strong>{claims.length}</strong></div>
                  <div><span className="material-icons" aria-hidden="true">groups</span><span>Peer reviews</span><strong>{reviews.length}</strong></div>
                  <div><span className="material-icons" aria-hidden="true">auto_stories</span><span>Public journal</span><strong>{latestUpdate ? "Active" : "No update"}</strong></div>
                </section>}
                {(tab === "Overview" || tab === "Journal") && (latestUpdate ? (
                  <section className="profile-latest-update ecosystem-panel">
                    <div className="profile-latest-update-header">
                      <div>
                        <span className="section-eyebrow">Latest public update</span>
                        <div className="profile-update-meta">
                          <span className="material-icons" aria-hidden="true">public</span>
                          <span>{blockDate(latestUpdate.created_at)}</span>
                        </div>
                      </div>
                      <NavLink to={`/chain/${encodeURIComponent(profile.id)}`}>View public chain →</NavLink>
                    </div>
                    <p className="profile-latest-update-text">{latestUpdate.narrative[0]}</p>
                    {latestUpdate.evidence_refs.length > 0 && (
                      <div className="profile-update-evidence">
                        <span className="material-icons" aria-hidden="true">verified</span>
                        {latestUpdate.evidence_refs.length} evidence reference{latestUpdate.evidence_refs.length === 1 ? '' : 's'} attached
                      </div>
                    )}
                  </section>
                ) : isOwnProfile ? (
                  <section className="profile-latest-update-empty ecosystem-panel">
                    <div>
                      <span className="section-eyebrow">Latest public update</span>
                      <h3>Your public record is ready.</h3>
                      <p>Share a short update from your workspace. It will be stored as a normal public block, not as a separate post record.</p>
                    </div>
                    <NavLink to="/console">Share an update →</NavLink>
                  </section>
                ) : <section className="ecosystem-panel profile-model-card">No public updates yet.</section>)}

                {(tab === "Overview" || tab === "Evidence") && <ProfileProvenance claims={claims} reviews={reviews} />}

                {(tab === "Overview" || tab === "Reputation") && profile.owner && (
                  <TrustReputation
                    subject={profile.owner}
                    agent={agent}
                    showPrivateStats={isOwnProfile}
                  />
                )}

                {(tab === "Overview" || tab === "Reputation") && <section className="profile-model-card ecosystem-panel">
                  <div className="profile-section-heading">
                    <span className="section-eyebrow">Derived identity model</span>
                    <h3>Identity confidence</h3>
                    <p>
                      OIP signals are probabilistic interpretations built above the evidence layer. They are not the same as verified Trust Protocol reputation.
                    </p>
                  </div>
                  <ScoresOIP scores={scores} />
                </section>}
              </div>
            }
          />
        )}
      </div>
    </>
  );
};

export { ProfilePage };
