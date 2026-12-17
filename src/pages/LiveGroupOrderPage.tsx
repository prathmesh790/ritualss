import React, { useEffect, useMemo, useState } from 'react';
import { CustomerShell } from '../components/CustomerShell';
import { computeDeliveryShares, formatTimeRemaining, useRituals } from '../store/RitualsContext';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  open: { label: 'OPEN FOR FOLLOWERS', cls: 'bg-success-container text-on-success-container' },
  preparing: { label: 'LOCKED · PREPARING', cls: 'bg-light-surface-container text-light-primary' },
  ready: { label: 'READY FOR PICKUP', cls: 'bg-success-container text-on-success-container' },
  out_for_delivery: { label: 'OUT FOR DELIVERY', cls: 'bg-warning-container text-on-warning-container' },
  delivered: { label: 'DELIVERED · OTP VERIFIED', cls: 'bg-success-container text-on-success-container' },
};

export function LiveGroupOrderPage() {
  const {
    session,
    loadingData,
    groupOrders,
    activeGroupId,
    products,
    cart,
    navigate,
    fetchGroupById,
    joinGroupWithCart,
    updateGroupParticipantItems,
    leaveGroup,
    lockGroupForKitchen,
    fetchHostGroupOtp,
    now,
  } = useRituals();

  const group = activeGroupId ? groupOrders.find((g) => g.id === activeGroupId) : groupOrders[0];
  const isHost = group ? group.hostHandle === session.handle : false;

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [editItemsOpen, setEditItemsOpen] = useState(false);
  const [draftQtyById, setDraftQtyById] = useState<Record<string, number>>({});
  const [hostOtp, setHostOtp] = useState<string>('');
  const [fetchingGroupId, setFetchingGroupId] = useState<string | null>(null);
  const [attemptedFetchIds, setAttemptedFetchIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (
      loadingData ||
      !activeGroupId ||
      group ||
      attemptedFetchIds[activeGroupId] ||
      !session.authenticated ||
      session.role !== 'customer'
    ) {
      return;
    }
    let cancelled = false;
    setFetchingGroupId(activeGroupId);
    fetchGroupById(activeGroupId).finally(() => {
      if (cancelled) return;
      setAttemptedFetchIds((prev) => ({ ...prev, [activeGroupId]: true }));
      setFetchingGroupId((current) => (current === activeGroupId ? null : current));
    });
    return () => {
      cancelled = true;
    };
  }, [loadingData, activeGroupId, group, attemptedFetchIds, session.authenticated, session.role, fetchGroupById]);

  useEffect(() => {
    setFeedback(null);
    setEditItemsOpen(false);
    setHostOtp('');
    if (group?.id && isHost) {
      fetchHostGroupOtp(group.id).then((otp) => {
        if (otp) setHostOtp(otp);
      });
    }
  }, [group?.id, isHost]);

  const storeMenu = useMemo(
    () => (group ? products.filter((p) => p.store === group.store) : []),
    [products, group]
  );

  if (!group && session.authenticated && (loadingData || (activeGroupId && fetchingGroupId === activeGroupId))) {
    return (
      <CustomerShell activeNav="groups">
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
            Loading group order...
          </div>
        </main>
      </CustomerShell>
    );
  }

  if (!group) {
    const missingSpecificGroup = Boolean(activeGroupId) && session.authenticated;
    return (
      <CustomerShell activeNav="groups">
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
          <div className="rituals-hero-gradient text-white rounded-xl p-gutter-xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm max-w-xl">
              <span className="w-fit px-3 py-1 rounded-full bg-white/12 text-[#F7A81B] font-label text-label-sm">
                Live Group Orders
              </span>
              <h1 className="font-headline text-headline-lg text-white">
                {!session.authenticated
                  ? 'Group orders from people you follow'
                  : missingSpecificGroup
                  ? 'Group order not found'
                  : 'No active group orders'}
              </h1>
              <p className="font-body text-body-md text-white/80 text-pretty">
                {!session.authenticated
                  ? 'Sign in or create an account to see live group runs from classmates you follow, or browse Campus Stores first.'
                  : missingSpecificGroup
                  ? 'This group order does not exist or is only visible to followers of its host.'
                  : 'Start a new group run from any Campus Store or wait for someone you follow to open one.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              {!session.authenticated && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('login', { returnTo: 'group-detail', groupId: activeGroupId || undefined })}
                    className="px-5 py-2.5 rounded-full bg-[#F7A81B] text-[#2A1700] font-label text-label-md hover:brightness-105 cursor-pointer"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('register')}
                    className="px-5 py-2.5 rounded-full bg-white/12 text-white border border-white/25 font-label text-label-md hover:bg-white/20 cursor-pointer"
                  >
                    Create account
                  </button>
                </>
              )}
              {missingSpecificGroup && groupOrders[0] && (
                <button
                  type="button"
                  onClick={() => navigate('group-detail', { groupId: groupOrders[0].id })}
                  className="px-5 py-2.5 rounded-full bg-[#F7A81B] text-[#2A1700] font-label text-label-md cursor-pointer"
                >
                  View active group ({groupOrders[0].code})
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('customer-home')}
                className="px-5 py-2.5 rounded-full bg-white text-[#063B2E] font-label text-label-md hover:bg-white/90 cursor-pointer"
              >
                Browse Campus Stores
              </button>
            </div>
          </div>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {[
              { icon: 'notifications_active', title: '1. Host opens a run', desc: 'Pick a campus store, set a join timer, and choose a common meeting spot.' },
              { icon: 'group_add', title: '2. Followers join in', desc: 'Only followers get alerted and can add items before the server deadline locks.' },
              { icon: 'splitscreen', title: '3. Delivery fee splits', desc: 'Delivery charges divide equally down to the paise across every participant.' },
            ].map((step) => (
              <div key={step.title} className="rituals-card p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="material-symbols-outlined text-light-primary text-headline-md" aria-hidden="true">
                  {step.icon}
                </span>
                <h2 className="font-title text-title-md text-light-on-surface">{step.title}</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">{step.desc}</p>
              </div>
            ))}
          </section>
        </main>
      </CustomerShell>
    );
  }

  const timer = formatTimeRemaining(group.deadlineAt, now);
  const isOpenForEdits = group.status === 'open' && !timer.expired;
  const shares = computeDeliveryShares(group.deliveryFee, group.participants.length);
  const totalItemsCount = group.participants.reduce(
    (sum, p) => sum + p.items.reduce((s, item) => s + item.qty, 0),
    0
  );
  const combinedItemsTotal = group.participants.reduce(
    (sum, p) => sum + p.items.reduce((s, item) => s + item.qty * item.price, 0),
    0
  );
  const combinedGroupTotal = combinedItemsTotal + group.deliveryFee;
  const userIndex = group.participants.findIndex((p) => p.handle === session.handle);
  const myParticipant = userIndex >= 0 ? group.participants[userIndex] : null;
  const userShare = userIndex >= 0 ? shares[userIndex] : shares[shares.length - 1] ?? group.deliveryFee;
  const savings = Math.max(0, group.deliveryFee - userShare);
  const minShare = shares.length ? Math.min(...shares) : group.deliveryFee;
  const maxShare = shares.length ? Math.max(...shares) : group.deliveryFee;
  const shareRangeLabel =
    minShare === maxShare ? `₹${minShare.toFixed(2)}` : `₹${minShare.toFixed(2)}–₹${maxShare.toFixed(2)}`;

  const statusMeta = STATUS_BADGE[group.status] ?? STATUS_BADGE.open;
  const totalPaise = Math.round(group.deliveryFee * 100);
  const basePaise = group.participants.length ? Math.floor(totalPaise / group.participants.length) : totalPaise;
  const remainderPaise = group.participants.length ? totalPaise % group.participants.length : 0;

  const openItemsEditor = () => {
    const initial: Record<string, number> = {};
    storeMenu.forEach((prod) => {
      const existing = myParticipant?.items.find((i) => i.productId === prod.id || i.name === prod.name);
      initial[prod.id] = existing?.qty ?? 0;
    });
    setDraftQtyById(initial);
    setEditItemsOpen(true);
  };

  const handleSaveParticipantItems = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextItems: { productId: string; qty: number }[] = [];
    storeMenu.forEach((prod) => {
      const q = draftQtyById[prod.id] ?? 0;
      if (q > 0 && prod.available) {
        nextItems.push({ productId: prod.id, qty: q });
      }
    });
    if (nextItems.length === 0) {
      setFeedback({ ok: false, text: 'Select at least one available item.' });
      return;
    }
    const res = await updateGroupParticipantItems(group.id, nextItems);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setEditItemsOpen(false);
  };

  const handleSyncOrJoin = async () => {
    const res = await joinGroupWithCart(group.id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleLeave = async () => {
    const res = await leaveGroup(group.id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <CustomerShell activeNav="groups">
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Contextual Back Link & Group Selector */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => navigate('customer-home')}
              className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Campus Stores</span>
            </button>

            {groupOrders.length > 1 && (
              <div className="flex flex-wrap items-center gap-gutter-xs">
                {groupOrders.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => navigate('group-detail', { groupId: g.id })}
                    className={`px-3 py-1 rounded-full font-mono text-mono-sm cursor-pointer ${
                      g.id === group.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {g.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('group-create')}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:opacity-90 cursor-pointer"
          >
            <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
              group_add
            </span>
            <span>Start my own group</span>
          </button>
        </div>

        {/* Group Order Hero Banner */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className={`inline-flex items-center gap-gutter-xs px-3 py-1 rounded-full font-label text-label-sm ${statusMeta.cls}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                <span>{statusMeta.label}</span>
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">Group {group.code}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                {group.offlinePaymentMode}
              </span>
            </div>

            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              {group.store} · Group Run
            </h1>

            <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-xs text-body-md text-light-on-surface-variant">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                  person_pin
                </span>
                <span>
                  Host: {group.hostName} ({group.hostHandle})
                </span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                  location_on
                </span>
                <span>
                  Meeting point: <strong className="font-medium text-light-on-surface">{group.meetingPoint}</strong>
                </span>
              </span>
            </div>
          </div>

          {/* Live Join Deadline Countdown */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md shrink-0">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Join deadline</span>
              <span className="font-mono text-mono-lg text-light-primary tabular-nums">{timer.label}</span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {group.closedAtLabel ? `Closed at ${group.closedAtLabel}` : group.closesAtLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {isOpenForEdits ? (
                <>
                  <button
                    type="button"
                    onClick={openItemsEditor}
                    className="inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
                  >
                    {userIndex >= 0 ? 'Add / Edit my items' : 'Join & add items'}
                  </button>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSyncOrJoin}
                      className="inline-flex items-center justify-center px-4 py-3 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
                    >
                      Sync from cart ({cart.reduce((s, i) => s + i.qty, 0)})
                    </button>
                  )}
                  {userIndex >= 0 && !isHost && (
                    <button
                      type="button"
                      onClick={handleLeave}
                      className="inline-flex items-center justify-center px-4 py-3 rounded-full border border-light-error text-light-error font-label text-label-md hover:bg-light-error-container whitespace-nowrap cursor-pointer"
                    >
                      Leave group
                    </button>
                  )}
                </>
              ) : (
                <span className="px-4 py-2 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                  Deadline closed · Late joins/edits rejected
                </span>
              )}
            </div>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className={`rounded-DEFAULT px-gutter-md py-gutter-sm font-body text-body-sm ${
              feedback.ok
                ? 'bg-success-container text-on-success-container'
                : 'bg-light-error-container text-light-on-error-container'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* 12-Col Detail Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left 8 Cols: Participants & Items Breakdown */}
          <section className="lg:col-span-8 flex flex-col gap-gutter-md" aria-label="Participants and Items">
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Participants ({group.participants.length})
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Combined order: {totalItemsCount} items · Frozen on closure
              </span>
            </div>

            {group.participants.map((participant, idx) => {
              const isMe = participant.handle === session.handle;
              const itemsTotal = participant.items.reduce((s, i) => s + i.qty * i.price, 0);
              const share = shares[idx] ?? 0;
              const due = itemsTotal + share;
              const hasRemainder = share > minShare;

              return (
                <article
                  key={participant.handle}
                  className={`bg-light-surface-container-lowest rounded-md p-gutter-md flex flex-col gap-gutter-sm ${
                    isMe ? 'border-2 border-light-primary' : 'border border-light-outline-variant'
                  }`}
                >
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-label-md shrink-0 ${
                          participant.isHost
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : isMe
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface'
                        }`}
                      >
                        {participant.initials}
                      </div>
                      <div>
                        <div className="flex items-center gap-gutter-xs">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {participant.name}
                            {isMe ? ' (You)' : ''}
                          </h3>
                          {participant.isHost && (
                            <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                              Host
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {participant.handle} · {participant.joinedAtLabel}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        {isMe ? 'Your due' : 'Due'}
                      </span>
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          isMe ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        ₹{due.toFixed(2)}
                      </span>
                    </div>
                  </header>

                  <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm flex flex-col gap-gutter-xs">
                    {participant.items.map((item, itemIdx) => (
                      <div
                        key={`${item.name}-${itemIdx}`}
                        className="flex items-center justify-between font-body text-body-sm text-light-on-surface"
                      >
                        <span>
                          {item.qty}× {item.name}{' '}
                          <span className="text-light-on-surface-variant font-mono text-[11px]">
                            (₹{item.price.toFixed(2)} each)
                          </span>
                        </span>
                        <span className="font-mono text-mono-sm tabular-nums">
                          ₹{(item.qty * item.price).toFixed(2)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant pt-gutter-xs border-t border-light-outline-variant">
                      <span>Items bill (subtotal)</span>
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums shrink-0">
                        ₹{itemsTotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                      <span>
                        + Equal delivery share (1/{group.participants.length} of ₹{group.deliveryFee.toFixed(2)}
                        {hasRemainder ? ', +1 paise remainder' : ''})
                      </span>
                      <span className="font-mono text-mono-sm tabular-nums shrink-0">₹{share.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between font-title text-title-md text-light-on-surface pt-gutter-xs border-t border-light-outline-variant">
                      <span>{isMe ? 'Your total bill' : `${participant.name.split(' ')[0]}'s total bill`}</span>
                      <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                        ₹{due.toFixed(2)}
                      </span>
                    </div>
                    {group.participants.length > 1 && (
                      <div className="flex items-center justify-between text-[11px] text-light-on-surface-variant tabular-nums">
                        <span>If ordered separately (₹{itemsTotal.toFixed(2)} + ₹{group.deliveryFee.toFixed(2)} del.)</span>
                        <span className="font-mono">
                          <span className="line-through">₹{(itemsTotal + group.deliveryFee).toFixed(2)}</span>{' '}
                          <span className="text-success font-medium">
                            · saves ₹{Math.max(0, group.deliveryFee - share).toFixed(2)}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {/* Right 4 Cols: Fee Split Summary & Host Delivery OTP */}
          <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
            {/* Fee Split & Combined Total Card */}
            <section
              className="rituals-card p-gutter-md flex flex-col gap-gutter-md"
              aria-label="Fee Split Summary"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">Group Bill &amp; Delivery Split</h2>

              <div className="bg-success-container text-on-success-container rounded-DEFAULT p-gutter-sm flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                  savings
                </span>
                <p className="font-body text-body-sm text-balance">
                  You save <strong className="font-medium tabular-nums">₹{savings.toFixed(2)}</strong> on delivery vs.
                  ordering alone.
                </p>
              </div>

              {/* Each Participant's Bill Summary */}
              <div className="rounded-DEFAULT bg-light-surface-container-low p-gutter-sm flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-primary">Each Participant&apos;s Bill</span>
                {group.participants.map((p, idx) => {
                  const pItems = p.items.reduce((s, i) => s + i.qty * i.price, 0);
                  const pShare = shares[idx] ?? 0;
                  const pTotal = pItems + pShare;
                  return (
                    <div
                      key={`${p.handle}-bill`}
                      className="flex items-center justify-between gap-gutter-xs font-body text-body-sm"
                    >
                      <span className="truncate text-light-on-surface">
                        {p.name.split(' ')[0]}{' '}
                        <span className="font-mono text-[11px] text-light-on-surface-variant">
                          (₹{pItems.toFixed(2)} + ₹{pShare.toFixed(2)})
                        </span>
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums shrink-0">
                        ₹{pTotal.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                <div className="flex items-center justify-between">
                  <span>Combined items bill ({totalItemsCount} items)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    ₹{combinedItemsTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>+ Total delivery charge ({totalPaise} paise)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    ₹{group.deliveryFee.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Delivery split ({group.participants.length} participants)</span>
                  <span className="font-mono text-mono-sm text-light-primary tabular-nums">{shareRangeLabel}</span>
                </div>
                <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant font-title text-title-md text-light-on-surface">
                  <span>Combined group bill (1 delivery)</span>
                  <span className="font-mono text-mono-md text-light-primary tabular-nums">
                    ₹{combinedGroupTotal.toFixed(2)}
                  </span>
                </div>
                {group.participants.length > 1 && (
                  <div className="flex items-center justify-between text-[12px] text-light-on-surface-variant tabular-nums">
                    <span>If {group.participants.length} ordered separately ({group.participants.length}× ₹{group.deliveryFee.toFixed(2)} del.)</span>
                    <span className="font-mono">
                      <span className="line-through">
                        ₹{(combinedItemsTotal + group.participants.length * group.deliveryFee).toFixed(2)}
                      </span>{' '}
                      <span className="text-success font-medium">
                        (-₹{((group.participants.length - 1) * group.deliveryFee).toFixed(2)})
                      </span>
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded-DEFAULT bg-light-surface-container-low p-gutter-sm font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                Integer-paise rule: {totalPaise}p ÷ {group.participants.length} = {basePaise}p base; remainder{' '}
                {remainderPaise}p allocated +1p to first {remainderPaise} participant(s) by join order. Sum = {totalPaise}p.
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant">
                All participants settle offline ({group.offlinePaymentMode}) at{' '}
                <strong className="font-medium text-light-on-surface">{group.meetingPoint}</strong> when the delivery
                arrives.
              </p>

              {isHost && isOpenForEdits && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await lockGroupForKitchen(group.id);
                    setFeedback({ ok: res.ok, text: res.message });
                  }}
                  className="w-full px-4 py-2.5 rounded-full border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
                >
                  Close &amp; send order to kitchen now
                </button>
              )}
            </section>

            {/* Strict Delivery OTP Privacy Card (FR-DEL-03 / NFR-PRIV-02) */}
            {!isHost ? (
              <section className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-light-on-surface-variant text-title-md" aria-hidden="true">
                    lock
                  </span>
                  <h2 className="font-headline text-title-md text-light-on-surface">Handoff OTP (Host Only)</h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                  For security, the delivery OTP is private to the host (
                  <span className="font-mono text-mono-sm">{group.hostHandle}</span>) and is never exposed to other
                  participants. Meet {group.hostName.split(' ')[0]} at {group.meetingPoint} to collect your items.
                </p>
              </section>
            ) : (
              <section className="bg-light-surface-container-lowest border-2 border-light-secondary-container rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-light-secondary text-title-md" aria-hidden="true">
                      verified_user
                    </span>
                    <h2 className="font-headline text-title-md text-light-on-surface">Host Delivery OTP</h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    Host only
                  </span>
                </div>
                <div className="bg-light-surface-container-low rounded-DEFAULT py-gutter-md px-gutter-md text-center">
                  <span className="font-mono text-mono-lg text-light-primary tracking-widest tabular-nums">
                    {(hostOtp || '····').split('').join(' ')}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                  Reveal this 4-digit code in person only to the assigned delivery boy at {group.meetingPoint} to verify
                  handoff.
                </p>
              </section>
            )}
          </aside>
        </div>
      </main>

      {/* Add / Edit Participant Items Modal (FR-GRP-03, FR-GRP-04) */}
      {editItemsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-group-items-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleSaveParticipantItems}
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-light-primary block">{group.store} · {group.code}</span>
                <h2 id="edit-group-items-title" className="font-headline text-headline-md text-light-on-surface">
                  Select Your Group Items
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditItemsOpen(false)}
                aria-label="Close item selector"
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="divide-y divide-light-outline-variant">
              {storeMenu.map((prod) => {
                const q = draftQtyById[prod.id] ?? 0;
                return (
                  <div key={prod.id} className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface">{prod.name}</p>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        ₹{prod.price} {prod.available ? '' : '· Unavailable'}
                      </span>
                    </div>

                    {prod.available ? (
                      <div className="inline-flex items-center border border-light-outline-variant rounded-full bg-light-surface-container-low shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQtyById((prev) => ({
                              ...prev,
                              [prod.id]: Math.max(0, (prev[prod.id] ?? 0) - 1),
                            }))
                          }
                          aria-label={`Decrease ${prod.name}`}
                          className="w-8 h-8 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2.5 font-mono text-mono-sm tabular-nums">{q}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQtyById((prev) => ({
                              ...prev,
                              [prod.id]: (prev[prod.id] ?? 0) + 1,
                            }))
                          }
                          aria-label={`Increase ${prod.name}`}
                          className="w-8 h-8 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                        Sold out
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setEditItemsOpen(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
              >
                Confirm items
              </button>
            </div>
          </form>
        </div>
      )}
    </CustomerShell>
  );
}
