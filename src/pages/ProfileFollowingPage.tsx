import React, { useState } from 'react';
import { CustomerShell } from '../components/CustomerShell';
import { useRituals } from '../store/RitualsContext';
import { CampusUser } from '../types';

export function ProfileFollowingPage() {
  const {
    session,
    campusUsers,
    followersCount,
    notifications,
    updateProfile,
    toggleFollowUser,
    lookupUserByHandle,
    markAllNotificationsRead,
    markNotificationRead,
    navigate,
  } = useRituals();

  const [copied, setCopied] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(session.name);
  const [profileBio, setProfileBio] = useState(session.bio);
  const [profileSaved, setProfileSaved] = useState(false);

  const [lookupInput, setLookupInput] = useState('');
  const [lookupResult, setLookupResult] = useState<CampusUser | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [followError, setFollowError] = useState<string | null>(null);

  const followingUsers = campusUsers.filter((u) => u.isFollowing);
  const displayUsers = campusUsers.filter((u) => u.isFollowing || u.handle === lookupResult?.handle);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(session.handle);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) return;
    const res = await updateProfile(profileName, profileBio);
    if (res.ok) {
      setEditingProfile(false);
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2500);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setFollowError(null);
    const query = lookupInput.trim();
    if (!query) {
      setLookupError('Please enter a public User ID to look up.');
      return;
    }

    const res = await lookupUserByHandle(query);
    if (res.user) {
      setLookupResult(res.user);
      setLookupError(null);
    } else {
      setLookupResult(null);
      setLookupError(res.error || 'No campus account matched that exact User ID.');
    }
  };

  const handleToggleFollow = async (handle: string, currentlyFollowing: boolean) => {
    const res = await toggleFollowUser(handle, currentlyFollowing);
    if (!res.ok && res.error) {
      setFollowError(res.error);
    } else {
      setFollowError(null);
    }
  };

  if (!session.authenticated) {
    return (
      <CustomerShell activeNav="following" showCartBadge={false}>
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
          <div className="rituals-hero-gradient text-white rounded-xl p-gutter-xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm max-w-xl">
              <span className="w-fit px-3 py-1 rounded-full bg-white/12 text-[#F7A81B] font-label text-label-sm">
                Campus Network &amp; Alerts
              </span>
              <h1 className="font-headline text-headline-lg text-white">
                Profile, Following &amp; Alerts
              </h1>
              <p className="font-body text-body-md text-white/80 text-pretty">
                Sign in or create a customer account to get your public User ID, follow classmates, and receive live
                group order alerts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              <button
                type="button"
                onClick={() => navigate('login', { returnTo: 'following' })}
                className="px-5 py-2.5 rounded-full bg-[#F7A81B] text-[#2A1700] font-label text-label-md hover:brightness-105 cursor-pointer"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => navigate('register')}
                className="px-5 py-2.5 rounded-full bg-white text-[#063B2E] font-label text-label-md hover:bg-white/90 cursor-pointer"
              >
                Create customer account
              </button>
              <button
                type="button"
                onClick={() => navigate('customer-home')}
                className="px-5 py-2.5 rounded-full bg-white/12 text-white border border-white/25 font-label text-label-md hover:bg-white/20 cursor-pointer"
              >
                Browse Stores
              </button>
            </div>
          </div>
        </main>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell activeNav="following" showCartBadge={false}>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 5 Cols: Profile & User ID Lookup */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Profile Card + Editable Fields (FR-USER-02) */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-md">
                <div className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-md shrink-0">
                  {session.initials}
                </div>
                <div>
                  <h1 className="font-headline text-title-lg text-light-on-surface">{session.name}</h1>
                  <div className="flex items-center gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-light-primary">{session.handle}</span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                    >
                      {copied ? 'Copied!' : 'Copy ID'}
                    </button>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant block mt-0.5">
                    {session.bio || 'Campus Member'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProfileName(session.name);
                  setProfileBio(session.bio);
                  setEditingProfile((v) => !v);
                }}
                className="px-3 py-1.5 rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary cursor-pointer shrink-0"
              >
                {editingProfile ? 'Cancel' : 'Edit profile'}
              </button>
            </div>

            {profileSaved && (
              <div className="rounded-DEFAULT bg-success-container text-on-success-container px-3 py-2 font-body text-body-sm">
                Permitted profile fields updated.
              </div>
            )}

            {editingProfile && (
              <form
                onSubmit={handleProfileSave}
                className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm"
              >
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Display name</span>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Campus bio / hostel</span>
                  <input
                    type="text"
                    value={profileBio}
                    onChange={(e) => setProfileBio(e.target.value)}
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-light-on-surface-variant">Public User ID (locked)</span>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={session.handle}
                      className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container px-3 py-1.5 font-mono text-mono-sm text-light-on-surface-variant"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-light-on-surface-variant">Email / Role (locked)</span>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={`${session.email} (${session.role})`}
                      className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container px-3 py-1.5 font-body text-body-sm text-light-on-surface-variant"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-fit px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container cursor-pointer"
                >
                  Save profile changes
                </button>
              </form>
            )}

            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Following</span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {followingUsers.length}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Followers</span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">{followersCount}</span>
              </div>
            </div>
          </div>

          {/* Find & Follow by Exact User ID (NFR-PRIV-01) */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface">Find by User ID</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Enter a friend&apos;s exact public user ID (try <span className="font-mono">@dev_mech</span> or{' '}
              <span className="font-mono">@priya_m</span>) to follow them. Exact lookup returns only public name and
              User ID—emails remain private.
            </p>

            <form onSubmit={handleLookup} className="flex gap-gutter-sm">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="e.g., @dev_mech"
                className="flex-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-4 py-2 font-mono text-mono-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
              >
                Find
              </button>
            </form>

            {lookupResult && (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-DEFAULT p-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div>
                  <p className="font-title text-title-md text-light-on-surface">{lookupResult.name}</p>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">{lookupResult.handle}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const current = campusUsers.find((u) => u.handle === lookupResult.handle);
                    const isFollowing = current?.isFollowing ?? lookupResult.isFollowing;
                    if (!isFollowing) {
                      await handleToggleFollow(lookupResult.handle, false);
                    }
                    setLookupResult(null);
                    setLookupInput('');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  {(campusUsers.find((u) => u.handle === lookupResult.handle)?.isFollowing ?? lookupResult.isFollowing)
                    ? 'Following'
                    : 'Follow'}
                </button>
              </div>
            )}

            {lookupError && <p className="font-body text-body-sm text-light-error">{lookupError}</p>}
          </div>
        </section>

        {/* Right 7 Cols: Following List & Follower Notifications */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
          {/* Following List */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface">People You Follow</h2>

            {followError && (
              <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                {followError}
              </div>
            )}

            {displayUsers.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                You are not following anyone yet. Look up a classmate&apos;s exact User ID to receive their group order
                alerts.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-light-outline-variant">
                {displayUsers.map((user) => (
                  <li key={user.handle} className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-label-md shrink-0 ${
                          user.note
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : 'bg-light-surface-container text-light-on-surface'
                        }`}
                      >
                        {user.initials}
                      </div>
                      <div>
                        <p className="font-title text-title-md text-light-on-surface">{user.name}</p>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {user.handle}
                          {user.note ? ` · ${user.note}` : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFollow(user.handle, user.isFollowing)}
                      className={`px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                        user.isFollowing
                          ? 'border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                          : 'border-light-primary bg-light-primary text-light-on-primary'
                      }`}
                    >
                      {user.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Follower Notifications */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">Notifications</h2>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {notifications.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">No alerts yet.</p>
              ) : (
                notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(notif.id);
                      if (notif.groupId) {
                        navigate('group-detail', { groupId: notif.groupId });
                      } else {
                        navigate('order-history');
                      }
                    }}
                    className={`w-full text-left rounded-DEFAULT p-gutter-md flex items-start justify-between gap-gutter-sm transition-colors duration-state-change cursor-pointer ${
                      notif.unread
                        ? 'bg-light-surface-container-low border border-light-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant'
                    }`}
                  >
                    <div>
                      <span
                        className={`font-label text-label-sm block ${
                          notif.unread ? 'text-light-primary' : 'text-light-on-surface-variant'
                        }`}
                      >
                        {notif.unread ? `Unread · ${notif.timeAgo}` : `Read · ${notif.timeAgo}`}
                      </span>
                      <p className="font-body text-body-md text-light-on-surface">
                        <strong>
                          {notif.hostName} ({notif.hostHandle})
                        </strong>{' '}
                        {notif.customMessage || `opened a group order for ${notif.store} (${notif.meetingPoint}).`}
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-light-primary text-title-md shrink-0" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
    </CustomerShell>
  );
}
