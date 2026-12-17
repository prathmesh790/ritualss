import React, { useMemo, useState } from 'react';
import { CustomerShell } from '../components/CustomerShell';
import { useRituals } from '../store/RitualsContext';
import { OfflinePaymentMode, StoreName } from '../types';

const PRESET_POINTS = ['Admin Block Arch', 'Main Gate Security Booth', 'Sports Complex Gate', 'Library Arcade'];
const WINDOW_OPTIONS = [10, 15, 30];

export function CreateGroupOrderPage() {
  const {
    session,
    restaurants,
    products,
    activeStore,
    cart,
    followersCount,
    addToCart,
    updateCartQty,
    getStoreDeliveryFee,
    platformFee,
    createGroupOrder,
    navigate,
  } = useRituals();

  const activeRestaurants = useMemo(() => restaurants.filter((r) => r.active), [restaurants]);
  const initialStore =
    activeRestaurants.find((r) => r.name === (cart[0]?.store ?? activeStore))?.name ??
    activeRestaurants[0]?.name ??
    activeStore;

  const [store, setStore] = useState<StoreName>(initialStore);
  const [meetingPoint, setMeetingPoint] = useState('Admin Block Arch');
  const [windowMinutes, setWindowMinutes] = useState<number>(15);
  const [customMinutes, setCustomMinutes] = useState<string>('15');
  const [paymentMode, setPaymentMode] = useState<OfflinePaymentMode>('Cash at meeting point');
  const [formError, setFormError] = useState<string | null>(null);

  const storeProducts = useMemo(
    () => products.filter((p) => p.store === store && p.available),
    [products, store]
  );

  const cartForStore = cart.filter((c) => c.store === store);
  const itemsToDisplay =
    cartForStore.length > 0
      ? cartForStore
      : cart.length > 0
      ? cart
      : storeProducts[0]
      ? [{ productId: storeProducts[0].id, name: storeProducts[0].name, price: storeProducts[0].price, qty: 1, store }]
      : [{ productId: 'default-chai', name: 'Masala Bun & Chai', price: 45, qty: 1, store }];

  const subtotal = itemsToDisplay.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryFee = getStoreDeliveryFee(store);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!session.authenticated) {
      setFormError('Please sign in as a customer to open a group order and notify your followers.');
      return;
    }
    const parsedMinutes = Number(customMinutes);
    if (!Number.isFinite(parsedMinutes) || parsedMinutes < 1) {
      setFormError('Join deadline must be at least 1 minute in the future.');
      return;
    }
    const res = await createGroupOrder({
      store,
      meetingPoint,
      windowMinutes: parsedMinutes,
      paymentMode,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not create group order.');
    }
  };

  return (
    <CustomerShell activeNav="groups" showCartBadge={false}>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <div>
          <button
            type="button"
            onClick={() => navigate('customer-home')}
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline mb-gutter-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Campus Stores</span>
          </button>
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            Start a Group Order
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Set a joining deadline and one common meeting point. Only your followers will be notified.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start" noValidate>
          {/* Left 7 Cols: Configuration */}
          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface">Group Details</h2>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Selected store (one store per group)</span>
              <select
                value={store}
                onChange={(e) => setStore(e.target.value as StoreName)}
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {activeRestaurants.map((rest) => (
                  <option key={rest.id} value={rest.name}>
                    {rest.name} (Delivery ₹{rest.deliveryFee})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Common meeting point</span>
              <input
                type="text"
                required
                value={meetingPoint}
                onChange={(e) => {
                  setMeetingPoint(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., Admin Block Arch, Main Gate Security"
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                All group items are delivered together to this single campus spot.
              </span>
            </label>

            {/* Quick Campus Preset Chips */}
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant mr-1">Presets:</span>
              {PRESET_POINTS.map((point) => (
                <button
                  key={point}
                  type="button"
                  onClick={() => setMeetingPoint(point)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                    meetingPoint === point
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                  }`}
                >
                  {point}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Join window duration (minutes)</span>
              <div className="grid grid-cols-4 gap-gutter-sm">
                {WINDOW_OPTIONS.map((mins) => {
                  const selected = windowMinutes === mins && Number(customMinutes) === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setWindowMinutes(mins);
                        setCustomMinutes(String(mins));
                        setFormError(null);
                      }}
                      className={`px-3 py-2.5 rounded-DEFAULT font-mono text-mono-sm transition-colors duration-state-change cursor-pointer ${
                        selected
                          ? 'border-2 border-light-primary bg-light-surface-container-low text-light-primary'
                          : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      {mins} mins
                    </button>
                  );
                })}
                <input
                  type="number"
                  aria-label="Custom join window minutes"
                  value={customMinutes}
                  onChange={(e) => {
                    setCustomMinutes(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setWindowMinutes(n);
                    setFormError(null);
                  }}
                  className="px-3 py-2 rounded-DEFAULT border border-light-outline-variant font-mono text-mono-sm text-center focus:border-light-primary focus:outline-none tabular-nums"
                />
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Server clock closes joins automatically after {customMinutes || 0} minutes.
              </span>
            </div>

            {/* Offline Payment Mode (FR-CHK-01) */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Offline payment handling</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {(['Cash at meeting point', 'UPI on handoff (Offline)'] as OfflinePaymentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`px-3.5 py-2.5 rounded-DEFAULT text-left font-label text-label-sm cursor-pointer ${
                      paymentMode === mode
                        ? 'border-2 border-light-primary bg-light-surface-container-low text-light-primary'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-md flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-light-primary text-title-lg shrink-0" aria-hidden="true">
                notifications_active
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                <strong className="font-medium text-light-on-surface">{followersCount} followers</strong> will receive an instant live
                alert when this group opens. Non-followers are never notified.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm"
              >
                {formError}
              </div>
            )}
          </section>

          {/* Right 5 Cols: Host Items & Launch CTA */}
          <aside className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">Your Host Items</h2>
              <span className="font-label text-label-sm text-light-primary">{store}</span>
            </div>

            <ul className="flex flex-col gap-gutter-sm divide-y divide-light-outline-variant">
              {itemsToDisplay.map((item, idx) => {
                const inCart = cart.some((c) => c.productId === item.productId);
                return (
                  <li
                    key={item.productId}
                    className={`${idx === 0 ? 'pt-gutter-xs' : 'pt-gutter-sm'} flex items-center justify-between gap-gutter-sm`}
                  >
                    <div className="min-w-0">
                      <p className="font-body text-body-md text-light-on-surface truncate">{item.name}</p>
                      <div className="flex items-center gap-gutter-sm mt-0.5">
                        {inCart && (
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
                        )}
                        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {inCart ? `× ₹${item.price}` : `${item.qty}× · ₹${item.price}`}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums shrink-0">
                      ₹{(item.price * item.qty).toFixed(2)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Quick Add Active Store Items */}
            {storeProducts.length > 0 && (
              <div className="pt-gutter-xs border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Quick add from {store}
                </span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {storeProducts.slice(0, 4).map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => addToCart(prod, 1)}
                      className="px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface hover:border-light-primary cursor-pointer"
                    >
                      + {prod.name} (₹{prod.price})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-gutter-sm border-t border-light-outline-variant bg-light-surface-container-low rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
              <span className="font-label text-label-sm text-light-primary">Host Bill Calculation</span>
              <div className="flex items-center justify-between">
                <span>Your items bill ({itemsToDisplay.reduce((s, i) => s + i.qty, 0)} items)</span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>+ Delivery charge (split equally)</span>
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                  ₹{deliveryFee.toFixed(2)} max
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Platform fee snapshot (recorded on group)</span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">₹{platformFee.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant font-title text-title-md text-light-on-surface">
                <span>Your bill (if solo)</span>
                <span className="font-mono text-mono-md text-light-primary tabular-nums">
                  ₹{(subtotal + deliveryFee).toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-gutter-xs pt-1 text-[11px] tabular-nums">
                <div className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1.5">
                  <span className="block text-light-on-surface-variant">With 2 participants</span>
                  <span className="font-mono text-light-primary">
                    ₹{(subtotal + deliveryFee / 2).toFixed(2)} (₹{(deliveryFee / 2).toFixed(2)} del.)
                  </span>
                </div>
                <div className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1.5">
                  <span className="block text-light-on-surface-variant">With 3 participants</span>
                  <span className="font-mono text-light-primary">
                    ₹{(subtotal + deliveryFee / 3).toFixed(2)} (₹{(deliveryFee / 3).toFixed(2)} del.)
                  </span>
                </div>
              </div>
            </div>

            {!session.authenticated ? (
              <button
                type="button"
                onClick={() => navigate('login', { returnTo: 'group-create' })}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                <span>Sign in to open group</span>
              </button>
            ) : (
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg transition-opacity duration-state-change hover:opacity-90 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  rocket_launch
                </span>
                <span>Open group &amp; notify followers</span>
              </button>
            )}
          </aside>
        </form>
      </main>
    </CustomerShell>
  );
}
