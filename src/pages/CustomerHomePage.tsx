import React, { useMemo, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { CustomerShell } from '../components/CustomerShell';
import { ProductVisual } from '../components/ProductVisual';
import { resolveMediaUrl } from '../store/apiClient';
import { computeDeliveryShares, formatTimeRemaining, useRituals } from '../store/RitualsContext';
import { OfflinePaymentMode, Product, StoreName } from '../types';

const MEETING_POINT_PRESETS = ['Admin Block Arch', 'Main Gate Security Booth', 'Library Arcade', 'Sports Complex Gate'];

export function CustomerHomePage() {
  const {
    session,
    restaurants,
    activeStore,
    setActiveStore,
    getStoreDeliveryFee,
    products,
    cart,
    addToCart,
    updateCartQty,
    groupOrders,
    campusUsers,
    platformFee,
    ads,
    placeIndividualOrder,
    navigate,
    now,
  } = useRituals();

  const [searchQuery, setSearchQuery] = useState('');
  const [confirmedOrderCode, setConfirmedOrderCode] = useState<string | null>(null);
  const [dismissedAdIds, setDismissedAdIds] = useState<string[]>([]);

  // FR-CAT-02: Product Details Modal state
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [modalQty, setModalQty] = useState(1);

  // FR-ORD-01 & FR-CHK-01: Individual Checkout Modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutMeetingPoint, setCheckoutMeetingPoint] = useState('Admin Block Arch');
  const [checkoutPaymentMode, setCheckoutPaymentMode] = useState<OfflinePaymentMode>('Cash at meeting point');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);

  const activeRestaurants = useMemo(() => restaurants.filter((r) => r.active), [restaurants]);

  const effectiveActiveStore = activeRestaurants.some((r) => r.name === activeStore)
    ? activeStore
    : activeRestaurants[0]?.name ?? activeStore;

  const followedHandles = useMemo(() => {
    const set = new Set(campusUsers.filter((u) => u.isFollowing).map((u) => u.handle));
    set.add(session.handle);
    return set;
  }, [campusUsers, session.handle]);

  const openFollowerGroups = useMemo(() => {
    return groupOrders.filter((g) => g.status === 'open' && followedHandles.has(g.hostHandle));
  }, [groupOrders, followedHandles]);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeNames = new Set(activeRestaurants.map((r) => r.name));
    return products.filter((p) => {
      if (!activeNames.has(p.store)) return false;
      if (q) {
        return p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.store.toLowerCase().includes(q);
      }
      return p.store === effectiveActiveStore;
    });
  }, [products, activeRestaurants, effectiveActiveStore, searchQuery]);

  const activeAds = ads.filter((a) => a.active && !dismissedAdIds.includes(a.id));

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartStore: StoreName = cart[0]?.store ?? effectiveActiveStore;
  const deliveryFee = getStoreDeliveryFee(cartStore);
  const individualTotal = subtotal > 0 ? subtotal + platformFee + deliveryFee : 0;

  const openProductDetail = (product: Product) => {
    setSelectedProduct(product);
    setModalQty(1);
    setCartFeedback(null);
  };

  const handleConfirmIndividualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (!session.authenticated) {
      setCheckoutError('Please sign in as a customer to place your order.');
      return;
    }
    if (!checkoutMeetingPoint.trim()) {
      setCheckoutError('Please specify a campus handoff point.');
      return;
    }
    const res = await placeIndividualOrder({
      meetingPoint: checkoutMeetingPoint.trim(),
      paymentMode: checkoutPaymentMode,
    });
    if (res.ok && res.order) {
      setConfirmedOrderCode(res.order.code);
      setCheckoutOpen(false);
    } else {
      setCheckoutError(res.error || 'Could not place order.');
    }
  };

  const scrollToCart = () => {
    document.getElementById('your-cart-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <CustomerShell activeNav="browse" onCartClick={scrollToCart}>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg">
        {/* Active Admin Campus Banner */}
        {activeAds.length > 0 && (
          <div className="mb-gutter-lg rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm min-w-0">
              {activeAds[0].imageUrl ? (
                <img
                  src={resolveMediaUrl(activeAds[0].imageUrl)}
                  alt={activeAds[0].title}
                  className="w-10 h-10 rounded-DEFAULT object-cover shrink-0 border border-light-outline-variant"
                />
              ) : (
                <span className="material-symbols-outlined text-light-secondary text-title-lg shrink-0" aria-hidden="true">
                  campaign
                </span>
              )}
              <div className="min-w-0">
                <p className="font-body text-body-sm text-light-on-surface truncate">
                  <strong className="font-medium">{activeAds[0].title}:</strong> {activeAds[0].subtitle}
                </p>
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  {activeAds[0].activeWindow}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAdIds((ids) => [...ids, activeAds[0].id])}
              aria-label="Dismiss announcement"
              className="p-1 text-light-on-surface-variant hover:text-light-on-surface rounded-DEFAULT shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Campus Hero Showcase */}
        <section className="mb-gutter-lg rituals-hero-gradient text-white rounded-xl p-gutter-lg md:p-gutter-xl shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm max-w-2xl">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <BrandMark className="w-9 h-9 ring-2 ring-white/25" />
              <span className="px-3 py-1 rounded-full bg-white/12 text-[#F7A81B] font-label text-label-sm">
                {activeRestaurants.length} Campus Stores Live
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 text-white/90 font-mono text-mono-sm">
                ₹0 online fees · Pay at handoff
              </span>
            </div>
            <h1 className="font-headline text-headline-lg md:text-display-lg text-white text-balance">
              Order campus favourites, split delivery with friends.
            </h1>
            <p className="font-body text-body-md text-white/80 text-pretty">
              Browse live menus, start a follower-only group run, or check out individually with OTP-verified pickup at
              your campus meeting spot.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate('group-create', { store: cartStore })}
              className="inline-flex items-center justify-center gap-gutter-xs px-5 py-3 rounded-full bg-[#F7A81B] text-[#2A1700] font-label text-label-lg hover:brightness-105 transition-all cursor-pointer shadow-sm whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                group_add
              </span>
              <span>Start a Group Order</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('group-detail')}
              className="inline-flex items-center justify-center gap-gutter-xs px-5 py-2.5 rounded-full bg-white/12 text-white border border-white/20 font-label text-label-md hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                groups
              </span>
              <span>Open Groups ({openFollowerGroups.length})</span>
            </button>
          </div>
        </section>

        {/* Top Store Switcher & Search Bar */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md mb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface text-balance">
              Campus Stores &amp; Menus
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Select a store below or search across every active campus kitchen.
            </p>
          </div>

          <label className="w-full lg:w-80">
            <span className="sr-only">Search menu or store</span>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined absolute left-3.5 text-light-outline text-title-md pointer-events-none"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chai, rolls, sandwiches..."
                className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant pl-10 pr-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none shadow-xs"
              />
            </div>
          </label>
        </section>

        {/* Store Filter Pills */}
        <section aria-label="Stores" className="flex flex-wrap items-center gap-gutter-sm mb-gutter-lg">
          {activeRestaurants.map((storeRec) => {
            const isSelected = effectiveActiveStore === storeRec.name;
            return (
              <button
                key={storeRec.id}
                type="button"
                onClick={() => {
                  setActiveStore(storeRec.name);
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-gutter-xs px-4 py-2 rounded-full font-label text-label-md transition-all duration-state-change whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary shadow-xs'
                    : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {storeRec.name.toLowerCase().includes('juice')
                    ? 'local_drink'
                    : storeRec.name.toLowerCase().includes('mart')
                    ? 'shopping_basket'
                    : 'storefront'}
                </span>
                <span>{storeRec.name}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${
                    isSelected ? 'bg-white/15 text-white' : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  ₹{storeRec.deliveryFee}
                </span>
              </button>
            );
          })}

          <div className="ml-auto hidden sm:flex items-center gap-gutter-xs px-3.5 py-1.5 rounded-full bg-light-surface-container border border-light-outline-variant/70 text-light-on-surface-variant">
            <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
              local_shipping
            </span>
            <span className="font-body text-body-sm tabular-nums">
              Standard delivery ₹{getStoreDeliveryFee(effectiveActiveStore)} · Split equally in groups
            </span>
          </div>
        </section>

        {/* Main 12-Col Grid: 8-Col Catalogue + 4-Col Right Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left 8 Cols: Product Grid */}
          <section className="lg:col-span-8 flex flex-col gap-gutter-md" aria-label={`${effectiveActiveStore} Menu`}>
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                {searchQuery.trim() ? `Search results for "${searchQuery.trim()}"` : `${effectiveActiveStore} · Menu`}
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Click any item for full details · Offline handoff payment
              </span>
            </div>

            {cartFeedback && (
              <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm">
                {cartFeedback}
              </div>
            )}

            {visibleProducts.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-lg text-light-outline" aria-hidden="true">
                  search_off
                </span>
                <p className="font-title text-title-md text-light-on-surface">No menu items match your search</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Try searching for chai, paneer roll, fries, or clear the filter.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-gutter-xs px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-stretch">
                {visibleProducts.map((product) => {
                  const inCartQty = cart.find((c) => c.productId === product.id)?.qty ?? 0;
                  return (
                    <article
                      key={product.id}
                      className="h-full rituals-card overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-light-primary/50"
                    >
                      <button
                        type="button"
                        onClick={() => openProductDetail(product)}
                        className="text-left group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        <ProductVisual product={product} />
                        <div className="p-gutter-md flex flex-col gap-gutter-xs">
                          <div className="flex items-start justify-between gap-gutter-sm">
                            <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">
                              {product.name}
                            </h3>
                            <span
                              className={`font-mono text-mono-md tabular-nums shrink-0 ${
                                product.available ? 'text-light-on-surface' : 'text-light-on-surface-variant'
                              }`}
                            >
                              ₹{product.price}
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                            {product.description}
                          </p>
                        </div>
                      </button>

                      <footer className="px-gutter-md py-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => openProductDetail(product)}
                          className={`font-label text-label-sm hover:underline cursor-pointer ${
                            product.available ? 'text-success' : 'text-light-error'
                          }`}
                        >
                          {product.available ? 'Details' : 'Unavailable'}
                        </button>

                        {product.available ? (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await addToCart(product, 1);
                              if (!res.ok && res.message) setCartFeedback(res.message);
                              else setCartFeedback(null);
                              setConfirmedOrderCode(null);
                            }}
                            className="inline-flex items-center gap-gutter-xs px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
                          >
                            <span>{inCartQty > 0 ? `Add (${inCartQty})` : 'Add to cart'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center gap-gutter-xs px-3.5 py-1.5 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md cursor-not-allowed whitespace-nowrap"
                          >
                            <span>Sold out</span>
                          </button>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right 4 Cols: Open Follower Group Orders + Cart Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-gutter-lg">
            {/* Open Follower Group Orders */}
            <section
              className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md shadow-xs"
              aria-label="Open Follower Group Orders"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-light-primary text-title-lg" aria-hidden="true">
                    groups
                  </span>
                  <h2 className="font-headline text-title-lg text-light-on-surface">Open Group Orders</h2>
                </div>
                <span className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-2 rounded-full bg-light-primary text-light-on-primary font-mono text-mono-sm tabular-nums">
                  {openFollowerGroups.length}
                </span>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant">
                Live runs started by people you follow. Join before the deadline to share the delivery fee.
              </p>

              {openFollowerGroups.length === 0 ? (
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                  <p className="font-title text-title-md text-light-on-surface">No open runs right now</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Follow classmates or start a new group order to notify your followers.
                  </p>
                </div>
              ) : (
                openFollowerGroups.map((group) => {
                  const timer = formatTimeRemaining(group.deadlineAt, now);
                  const shares = computeDeliveryShares(group.deliveryFee, group.participants.length);
                  const baseShare = shares[shares.length - 1] ?? group.deliveryFee;

                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => navigate('group-detail', { groupId: group.id })}
                      className="w-full text-left block bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md transition-colors duration-state-change hover:border-light-primary cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-gutter-sm mb-gutter-sm">
                        <div>
                          <span className="font-label text-label-sm text-light-primary block">
                            Host: {group.hostName} ({group.hostHandle})
                          </span>
                          <h3 className="font-title text-title-md text-light-on-surface">{group.store}</h3>
                        </div>

                        {timer.isUrgent ? (
                          <span className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
                            <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                              schedule
                            </span>
                            <span className="tabular-nums">{timer.shortLabel}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                            <span className="tabular-nums">{timer.shortLabel}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-gutter-xs text-body-sm text-light-on-surface-variant mb-gutter-sm">
                        <div className="flex items-center gap-gutter-xs">
                          <span className="material-symbols-outlined text-label-lg text-light-outline" aria-hidden="true">
                            location_on
                          </span>
                          <span>{group.meetingPoint}</span>
                        </div>
                        <div className="flex items-center gap-gutter-xs">
                          <span className="material-symbols-outlined text-label-lg text-light-outline" aria-hidden="true">
                            splitscreen
                          </span>
                          <span className="tabular-nums">
                            {group.participants.length} joined · ₹{baseShare.toFixed(2)} delivery share
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
                        <span className="font-label text-label-md text-light-primary">View &amp; join group</span>
                        <span className="material-symbols-outlined text-light-primary text-title-md" aria-hidden="true">
                          arrow_forward
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </section>

            {/* Cart & Order Mode Box */}
            <section
              id="your-cart-section"
              className="rituals-card p-gutter-md flex flex-col gap-gutter-md"
              aria-label="Your Cart"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-lg text-light-on-surface">Your Cart</h2>
                <span className="font-label text-label-sm text-light-on-surface-variant">{cartStore}</span>
              </div>

              {cart.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant py-gutter-sm">
                  Your cart is empty. Add items from the menu to place an individual or group order.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm divide-y divide-light-outline-variant">
                  {cart.map((item, index) => (
                    <li
                      key={item.productId}
                      className={`${index === 0 ? 'pt-gutter-xs' : 'pt-gutter-sm'} flex items-center justify-between gap-gutter-sm`}
                    >
                      <div className="min-w-0">
                        <p className="font-body text-body-md text-light-on-surface truncate">{item.name}</p>
                        <div className="flex items-center gap-gutter-sm mt-0.5">
                          <div className="inline-flex items-center border border-light-outline-variant rounded-full bg-light-surface-container-low">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, -1)}
                              aria-label={`Decrease ${item.name}`}
                              className="w-6 h-6 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                            >
                              -
                            </button>
                            <span className="px-1.5 font-mono text-mono-sm tabular-nums">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, 1)}
                              aria-label={`Increase ${item.name}`}
                              className="w-6 h-6 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            × ₹{item.price}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums shrink-0">
                        ₹{item.price * item.qty}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-gutter-sm border-t border-light-outline-variant bg-light-surface-container-low/70 rounded-DEFAULT p-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-primary">Bill Calculation</span>
                <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                  <span>Items bill ({cart.reduce((s, i) => s + i.qty, 0)} items)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                  <span>+ Platform fee (Admin)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    ₹{(cart.length > 0 ? platformFee : 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                  <span>+ Delivery charge (individual)</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    ₹{(cart.length > 0 ? deliveryFee : 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant font-title text-title-md text-light-on-surface">
                  <span>Individual bill total</span>
                  <span className="font-mono text-mono-md text-light-primary tabular-nums">
                    ₹{individualTotal.toFixed(2)}
                  </span>
                </div>
                {cart.length > 0 && (
                  <p className="font-body text-[11px] text-light-on-surface-variant pt-0.5 tabular-nums">
                    With 1 friend in a group: only 1 delivery charge (₹{deliveryFee.toFixed(2)} ÷ 2 ={' '}
                    ₹{(deliveryFee / 2).toFixed(2)} each) → your bill is{' '}
                    <strong className="font-medium text-light-primary">
                      ₹{(subtotal + deliveryFee / 2).toFixed(2)}
                    </strong>
                  </p>
                )}
              </div>

              {confirmedOrderCode && (
                <div className="rounded-DEFAULT bg-success-container text-on-success-container p-gutter-sm font-body text-body-sm">
                  Order <strong className="font-mono">{confirmedOrderCode}</strong> confirmed!{' '}
                  <button
                    type="button"
                    onClick={() => navigate('order-history')}
                    className="underline font-medium cursor-pointer"
                  >
                    View in Order History
                  </button>
                  .
                </div>
              )}

              <div className="flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => navigate('group-create', { store: cartStore })}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg transition-opacity duration-state-change hover:opacity-90 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    group_add
                  </span>
                  <span>Start group order</span>
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    setCheckoutError(null);
                    setCheckoutOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg transition-colors duration-state-change hover:bg-light-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Checkout individual order</span>
                </button>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* Product Details Modal (FR-CAT-02) */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-xl">
            <ProductVisual product={selectedProduct} />
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start justify-between gap-gutter-sm">
                <div>
                  <span className="font-label text-label-sm text-light-primary block">{selectedProduct.store}</span>
                  <h2 id="product-modal-title" className="font-headline text-headline-md text-light-on-surface">
                    {selectedProduct.name}
                  </h2>
                </div>
                <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                  ₹{selectedProduct.price}
                </span>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {selectedProduct.description}
              </p>

              <div className="flex items-center justify-between py-gutter-xs border-y border-light-outline-variant">
                <span className="font-label text-label-md text-light-on-surface">Availability</span>
                <span
                  className={`px-3 py-0.5 rounded-full font-label text-label-sm ${
                    selectedProduct.available
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  {selectedProduct.available ? 'In stock' : 'Unavailable — cannot add to checkout'}
                </span>
              </div>

              {selectedProduct.available && (
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface">Quantity</span>
                  <div className="inline-flex items-center border border-light-outline-variant rounded-full bg-light-surface-container-low">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-3 font-mono text-mono-md tabular-nums">{modalQty}</span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="w-8 h-8 flex items-center justify-center text-light-on-surface hover:text-light-primary cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!selectedProduct.available}
                  onClick={async () => {
                    const res = await addToCart(selectedProduct, modalQty);
                    if (!res.ok && res.message) {
                      setCartFeedback(res.message);
                    } else {
                      setCartFeedback(null);
                      setConfirmedOrderCode(null);
                      setSelectedProduct(null);
                    }
                  }}
                  className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {selectedProduct.available
                    ? `Add ${modalQty} · ₹${selectedProduct.price * modalQty}`
                    : 'Unavailable'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Order Checkout Modal (FR-ORD-01, FR-CHK-01) */}
      {checkoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleConfirmIndividualOrder}
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-light-primary block">Individual Checkout</span>
                <h2 id="checkout-modal-title" className="font-headline text-headline-md text-light-on-surface">
                  Confirm Offline Order
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Campus handoff point</span>
              <input
                type="text"
                required
                value={checkoutMeetingPoint}
                onChange={(e) => setCheckoutMeetingPoint(e.target.value)}
                placeholder="e.g., Admin Block Arch"
                className="w-full rounded-DEFAULT border border-light-outline-variant px-3.5 py-2 font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap gap-gutter-xs">
              {MEETING_POINT_PRESETS.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setCheckoutMeetingPoint(pt)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                    checkoutMeetingPoint === pt
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Offline payment mode</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {(['Cash at meeting point', 'UPI on handoff (Offline)'] as OfflinePaymentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCheckoutPaymentMode(mode)}
                    className={`px-3.5 py-2.5 rounded-DEFAULT text-left font-label text-label-sm cursor-pointer ${
                      checkoutPaymentMode === mode
                        ? 'border-2 border-light-primary bg-light-surface-container-low text-light-primary'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                No online payment gateway is used; pay directly at handoff.
              </span>
            </div>

            <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-xs font-body text-body-sm">
              <span className="font-label text-label-sm text-light-primary mb-0.5">Itemized Bill</span>
              {cart.map((item) => (
                <div key={item.productId} className="flex justify-between text-light-on-surface-variant">
                  <span>
                    {item.qty}× {item.name} (₹{item.price})
                  </span>
                  <span className="font-mono tabular-nums text-light-on-surface">
                    ₹{(item.qty * item.price).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-gutter-xs border-t border-light-outline-variant">
                <span>Items bill ({cart.reduce((s, i) => s + i.qty, 0)} items)</span>
                <span className="font-mono tabular-nums">₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>+ Additional platform fee (Admin snapshot)</span>
                <span className="font-mono tabular-nums">₹{platformFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>+ Delivery charge ({cartStore})</span>
                <span className="font-mono tabular-nums">₹{deliveryFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-gutter-xs border-t border-light-outline-variant font-title text-title-md text-light-on-surface">
                <span>Total bill payable offline</span>
                <span className="font-mono text-light-primary tabular-nums">₹{individualTotal.toFixed(2)}</span>
              </div>
            </div>

            {checkoutError && (
              <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                {checkoutError}
              </div>
            )}

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface cursor-pointer"
              >
                Cancel
              </button>
              {!session.authenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('login', { returnTo: 'customer-home' })}
                  className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                >
                  Sign in to place order · ₹{individualTotal}
                </button>
              ) : (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                >
                  Confirm offline order · ₹{individualTotal}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </CustomerShell>
  );
}
