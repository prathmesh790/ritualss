import React, { useMemo, useState } from 'react';
import { CustomerShell } from '../components/CustomerShell';
import { formatTimeRemaining, useRituals } from '../store/RitualsContext';
import { CartItem, GroupParticipantItem, OfflinePaymentMode, StoreName } from '../types';

type OrderFilter = 'all' | 'group' | 'individual';

const TIMELINE_STAGES = [
  'Pending Accept',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered · OTP verified',
] as const;

interface UnifiedOrderCard {
  id: string;
  type: 'group' | 'individual';
  code: string;
  statusLabel: string;
  stageIndex: number;
  statusVariant: 'open' | 'delivered';
  dateLabel: string;
  title: string;
  summary: string;
  meetingPoint: string;
  offlinePaymentMode: OfflinePaymentMode;
  itemsList: GroupParticipantItem[];
  itemsSubtotal: number;
  deliveryCharge: number;
  totalGroupDeliveryFee?: number;
  participantCount?: number;
  platformFee: number;
  feeBreakdown: string;
  amountLabel: string;
  amountValue: number;
  groupId?: string;
  reorderItems?: CartItem[];
  store: StoreName;
}

function mapGroupStatusToStage(status: string): number {
  switch (status) {
    case 'open':
      return 0;
    case 'preparing':
      return 1;
    case 'ready':
      return 2;
    case 'out_for_delivery':
      return 3;
    case 'delivered':
      return 4;
    default:
      return 1;
  }
}

function mapIndividualStatusToStage(status: string): number {
  const idx = TIMELINE_STAGES.findIndex((s) => s.toLowerCase() === status.toLowerCase());
  return idx >= 0 ? idx : 0;
}

export function OrderHistoryPage() {
  const {
    session,
    groupOrders,
    historicalGroupRuns,
    individualOrders,
    products,
    navigate,
    replaceCartWithItems,
    now,
  } = useRituals();

  const [filter, setFilter] = useState<OrderFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const allCards = useMemo<UnifiedOrderCard[]>(() => {
    const indivCards: UnifiedOrderCard[] = individualOrders.map((o) => {
      const itemsText = o.items.map((i) => `${i.qty}× ${i.name}`).join(', ');
      const matchedItems: CartItem[] = o.items.map((item) => {
        const prod = products.find((p) => p.id === item.productId || p.name === item.name);
        return {
          productId: prod?.id ?? item.productId ?? `re-${item.name}`,
          name: item.name,
          price: item.price,
          qty: item.qty,
          store: prod?.store ?? o.store,
        };
      });

      return {
        id: o.id,
        type: 'individual',
        code: o.code,
        statusLabel: o.status,
        stageIndex: mapIndividualStatusToStage(o.status),
        statusVariant: o.status.includes('Delivered') ? 'delivered' : 'open',
        dateLabel: o.createdAtLabel,
        title: `${o.store} (Individual)`,
        summary: `${itemsText} · ${o.offlinePaymentMode} at ${o.meetingPoint}`,
        meetingPoint: o.meetingPoint,
        offlinePaymentMode: o.offlinePaymentMode,
        itemsList: o.items,
        itemsSubtotal: o.subtotal,
        deliveryCharge: o.deliveryFee,
        platformFee: o.platformFee,
        feeBreakdown: `Items ₹${o.subtotal.toFixed(2)} + Additional fee ₹${o.platformFee.toFixed(2)} + Delivery ₹${o.deliveryFee.toFixed(2)}`,
        amountLabel: o.status.includes('Delivered') ? 'Total paid' : 'Offline due',
        amountValue: o.total,
        reorderItems: matchedItems,
        store: o.store,
      };
    });

    const groupCards: UnifiedOrderCard[] = historicalGroupRuns.map((h) => {
      const liveMatch = groupOrders.find((g) => g.id === h.id);
      const isDelivered = h.status === 'delivered';
      const timer = liveMatch ? formatTimeRemaining(liveMatch.deadlineAt, now) : null;
      const myItemsSubtotal = h.myItems.reduce((sum, item) => sum + item.qty * item.price, 0);
      return {
        id: h.id,
        type: 'group',
        code: h.code,
        statusLabel: isDelivered
          ? 'Delivered · OTP verified'
          : h.status === 'open' && timer
          ? `OPEN · ${timer.shortLabel} left`
          : h.status.replace(/_/g, ' ').toUpperCase(),
        stageIndex: mapGroupStatusToStage(h.status),
        statusVariant: isDelivered ? 'delivered' : 'open',
        dateLabel: h.dateLabel,
        title: `${h.store} (Group Run)`,
        summary: `${h.summary} · Meeting point: ${h.meetingPoint}`,
        meetingPoint: h.meetingPoint,
        offlinePaymentMode: h.offlinePaymentMode,
        itemsList: h.myItems,
        itemsSubtotal: myItemsSubtotal,
        deliveryCharge: h.myDeliveryShare,
        totalGroupDeliveryFee: h.deliveryFee,
        participantCount: h.participantCount,
        platformFee: h.platformFeeSnapshot,
        feeBreakdown: `Items ₹${myItemsSubtotal.toFixed(2)} + Delivery share ₹${h.myDeliveryShare.toFixed(2)} (1/${h.participantCount} of ₹${h.deliveryFee.toFixed(2)})`,
        amountLabel: isDelivered ? 'Total paid' : 'Your share',
        amountValue: h.totalPaid,
        groupId: h.id,
        reorderItems: h.reorderItems,
        store: h.store,
      };
    });

    return [...groupCards, ...indivCards];
  }, [groupOrders, individualOrders, historicalGroupRuns, products, now]);

  const groupCount = allCards.filter((c) => c.type === 'group').length;
  const indivCount = allCards.filter((c) => c.type === 'individual').length;
  const filteredCards = allCards.filter((c) => filter === 'all' || c.type === filter);

  return (
    <CustomerShell activeNav="history" showCartBadge={false}>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">Order History</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Track active group runs, individual orders, status timelines, and completed OTP handoffs.
            </p>
          </div>

          <div className="flex items-center gap-gutter-xs bg-light-surface-container p-1 rounded-full border border-light-outline-variant">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                filter === 'all'
                  ? 'bg-light-surface-container-lowest text-light-on-surface'
                  : 'text-light-on-surface-variant'
              }`}
            >
              All ({allCards.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('group')}
              className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                filter === 'group'
                  ? 'bg-light-surface-container-lowest text-light-on-surface'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Group ({groupCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('individual')}
              className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                filter === 'individual'
                  ? 'bg-light-surface-container-lowest text-light-on-surface'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Individual ({indivCount})
            </button>
          </div>
        </div>

        <section className="flex flex-col gap-gutter-md" aria-label="Orders">
          {filteredCards.length === 0 ? (
            <div className="rituals-card p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <div className="w-14 h-14 rounded-full bg-light-surface-container text-light-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">
                  receipt_long
                </span>
              </div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                {session.authenticated ? 'No orders in this category yet' : 'Sign in to view your order history'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                {session.authenticated
                  ? 'Browse Campus Stores to place an individual order or join a follower group.'
                  : 'Your past individual orders, live fulfilment timelines, and group runs appear here once you sign in.'}
              </p>
              <div className="mt-gutter-xs flex flex-wrap items-center justify-center gap-gutter-sm">
                {!session.authenticated && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('login', { returnTo: 'order-history' })}
                      className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('register')}
                      className="px-5 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
                    >
                      Create account
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => navigate('customer-home')}
                  className={`px-5 py-2.5 rounded-full font-label text-label-md cursor-pointer ${
                    session.authenticated
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  Browse Campus Stores
                </button>
              </div>
            </div>
          ) : (
            filteredCards.map((order) => {
              const isExpanded = expandedId === order.id;
              return (
                <article
                  key={order.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span
                          className={`font-mono text-mono-sm ${
                            order.statusVariant === 'open' ? 'text-light-primary' : 'text-light-on-surface-variant'
                          }`}
                        >
                          {order.code}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            order.statusVariant === 'open'
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-light-surface-container text-light-on-surface'
                          }`}
                        >
                          {order.statusLabel}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">{order.dateLabel}</span>
                      </div>

                      <h2 className="font-title text-title-lg text-light-on-surface">{order.title}</h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">{order.summary}</p>
                      <div className="flex flex-wrap items-center gap-gutter-xs pt-1 font-mono text-[11px] tabular-nums">
                        <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface">
                          Items ₹{order.itemsSubtotal.toFixed(2)}
                        </span>
                        {order.type === 'individual' && (
                          <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant">
                            Platform fee ₹{order.platformFee.toFixed(2)}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-primary">
                          {order.type === 'group'
                            ? `Delivery share ₹${order.deliveryCharge.toFixed(2)} (1/${order.participantCount ?? 1} of ₹${(order.totalGroupDeliveryFee ?? order.deliveryCharge).toFixed(2)})`
                            : `Delivery ₹${order.deliveryCharge.toFixed(2)}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                      <div className="text-right mr-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant block">
                          {order.amountLabel}
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          ₹{order.amountValue.toFixed(2)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : order.id)}
                        className="px-3.5 py-2 rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
                      >
                        {isExpanded ? 'Hide timeline' : 'Order details'}
                      </button>

                      {order.groupId ? (
                        <button
                          type="button"
                          onClick={() => navigate('group-detail', { groupId: order.groupId })}
                          className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
                        >
                          View live group
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (order.reorderItems) {
                              replaceCartWithItems(order.reorderItems, order.reorderItems[0]?.store ?? order.store);
                            } else {
                              navigate('customer-home');
                            }
                          }}
                          className="px-4 py-2 rounded-full border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap cursor-pointer"
                        >
                          Reorder
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Status Timeline & Fee Breakdown (FR-HIS-01) */}
                  {isExpanded && (
                    <div className="pt-gutter-md border-t border-light-outline-variant bg-light-surface-container-low rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-md">
                      <div>
                        <span className="font-label text-label-sm text-light-on-surface-variant block mb-gutter-xs">
                          Fulfilment timeline
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-xs">
                          {TIMELINE_STAGES.map((stage, idx) => {
                            const reached = idx <= order.stageIndex;
                            return (
                              <div
                                key={stage}
                                className={`px-2.5 py-2 rounded-DEFAULT border font-label text-[11px] flex items-center gap-1.5 ${
                                  reached
                                    ? 'bg-success-container text-on-success-container border-transparent'
                                    : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                                }`}
                              >
                                <span className="material-symbols-outlined text-label-md shrink-0" aria-hidden="true">
                                  {reached ? 'check_circle' : 'radio_button_unchecked'}
                                </span>
                                <span>{stage}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md font-body text-body-sm">
                        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-DEFAULT p-gutter-sm flex flex-col gap-1.5">
                          <span className="font-label text-label-sm text-light-primary block">
                            Itemized Bill Receipt
                          </span>
                          <ul className="flex flex-col gap-1">
                            {order.itemsList.map((it, idx) => (
                              <li key={`${it.name}-${idx}`} className="flex justify-between">
                                <span>
                                  {it.qty}× {it.name}{' '}
                                  <span className="font-mono text-[11px] text-light-on-surface-variant">
                                    (₹{it.price.toFixed(2)})
                                  </span>
                                </span>
                                <span className="font-mono tabular-nums">₹{(it.qty * it.price).toFixed(2)}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="pt-1.5 mt-1 border-t border-light-outline-variant flex flex-col gap-1 text-light-on-surface-variant">
                            <div className="flex justify-between">
                              <span>Items bill (subtotal)</span>
                              <span className="font-mono text-light-on-surface tabular-nums">
                                ₹{order.itemsSubtotal.toFixed(2)}
                              </span>
                            </div>
                            {order.type === 'individual' ? (
                              <div className="flex justify-between">
                                <span>+ Platform fee (Admin)</span>
                                <span className="font-mono text-light-on-surface tabular-nums">
                                  ₹{order.platformFee.toFixed(2)}
                                </span>
                              </div>
                            ) : (
                              <div className="flex justify-between">
                                <span>Platform fee snapshot</span>
                                <span className="font-mono tabular-nums">₹{order.platformFee.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span>
                                {order.type === 'group'
                                  ? `+ Delivery share (1/${order.participantCount ?? 1} of ₹${(order.totalGroupDeliveryFee ?? order.deliveryCharge).toFixed(2)})`
                                  : '+ Delivery charge'}
                              </span>
                              <span className="font-mono text-light-on-surface tabular-nums">
                                ₹{order.deliveryCharge.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between pt-1.5 border-t border-light-outline-variant font-title text-title-md text-light-on-surface">
                              <span>{order.amountLabel}</span>
                              <span className="font-mono text-light-primary tabular-nums">
                                ₹{order.amountValue.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-DEFAULT p-gutter-sm flex flex-col gap-1.5">
                          <span className="font-label text-label-sm text-light-primary block">
                            Payment &amp; Handoff Details
                          </span>
                          <span className="text-light-on-surface">Mode: {order.offlinePaymentMode}</span>
                          <span className="text-light-on-surface">Handoff: {order.meetingPoint}</span>
                          <span className="text-light-on-surface-variant font-mono text-[12px] tabular-nums pt-1">
                            {order.feeBreakdown}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </main>
    </CustomerShell>
  );
}
