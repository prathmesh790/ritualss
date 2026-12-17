import React, { useEffect, useMemo, useState } from 'react';
import { PartnerHeader } from '../components/PartnerHeader';
import { resolveMediaUrl } from '../store/apiClient';
import { useRituals } from '../store/RitualsContext';
import { ManagedAccount } from '../types';

type AdminTab = 'overview' | 'users' | 'restaurants' | 'delivery' | 'ads' | 'audit';

const ALLOWED_AD_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AD_IMAGE_BYTES = 2 * 1024 * 1024;

export function AdminDashboardPage() {
  const {
    session,
    platformFee,
    ads,
    accounts,
    restaurants,
    deliveryStaff,
    restaurantOrders,
    groupOrders,
    auditLogs,
    updatePlatformFee,
    toggleAd,
    createAd,
    toggleAccountStatus,
    updateAccountRole,
    createRestaurant,
    toggleRestaurantStatus,
    createDeliveryStaff,
    toggleDeliveryStaffStatus,
    assignDeliveryBoyToOrder,
  } = useRituals();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // Additional Charges state
  const [feeInput, setFeeInput] = useState<string>(String(platformFee));
  const [chargeSaved, setChargeSaved] = useState(false);

  useEffect(() => {
    setFeeInput(String(platformFee));
  }, [platformFee]);

  // User search state
  const [userSearch, setUserSearch] = useState('');

  // Restaurant form state
  const [restName, setRestName] = useState('');
  const [restContext, setRestContext] = useState('');
  const [restFee, setRestFee] = useState('40');
  const [restEmail, setRestEmail] = useState('');

  // Delivery boy form state
  const [staffName, setStaffName] = useState('');
  const [staffHandle, setStaffHandle] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [assignChoice, setAssignChoice] = useState<Record<string, string>>({});

  // Ad creation state
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adPlacement, setAdPlacement] = useState('Customer Home');
  const [adWindow, setAdWindow] = useState('All day');
  const [adImageFile, setAdImageFile] = useState<File | undefined>(undefined);
  const [adUploadError, setAdUploadError] = useState<string | null>(null);

  // Audit filter
  const [auditSearch, setAuditSearch] = useState('');

  const filteredAccounts = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.identifier.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q)
    );
  }, [accounts, userSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const handleSaveCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFee = Number(feeInput);
    if (!Number.isFinite(numericFee) || numericFee < 0) return;
    await updatePlatformFee(numericFee);
    setChargeSaved(true);
    window.setTimeout(() => setChargeSaved(false), 3000);
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restName.trim() || !restContext.trim() || !restEmail.trim()) return;
    const res = await createRestaurant({
      name: restName,
      meetingContext: restContext,
      deliveryFee: Number(restFee) || 40,
      managerEmail: restEmail,
    });
    if (res.ok) {
      setRestName('');
      setRestContext('');
      setRestFee('40');
      setRestEmail('');
    }
  };

  const handleCreateDeliveryStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim() || !staffHandle.trim()) return;
    const res = await createDeliveryStaff({
      name: staffName,
      email: staffEmail,
      handle: staffHandle,
    });
    if (res.ok) {
      setStaffName('');
      setStaffHandle('');
      setStaffEmail('');
    }
  };

  const handleAdImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAdUploadError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setAdImageFile(undefined);
      return;
    }
    if (!ALLOWED_AD_IMAGE_TYPES.includes(file.type)) {
      setAdUploadError('Unsupported ad image format. Only JPG, PNG, and WEBP are permitted.');
      return;
    }
    if (file.size > MAX_AD_IMAGE_BYTES) {
      setAdUploadError('Ad image exceeds 2 MB limit.');
      return;
    }
    setAdImageFile(file);
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() || !adSubtitle.trim()) return;
    const res = await createAd({
      title: adTitle,
      subtitle: adSubtitle,
      placement: adPlacement,
      activeWindow: adWindow,
      imageFile: adImageFile,
    });
    if (res.ok) {
      setAdTitle('');
      setAdSubtitle('');
      setAdImageFile(undefined);
    } else if (res.error) {
      setAdUploadError(res.error);
    }
  };

  const readyOrders = restaurantOrders.filter((o) => o.status === 'Ready for Pickup');

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PartnerHeader brandTitle="Rituals · Admin" email={session.email || 'admin@rituals.local'} />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Platform Administration</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage users, restaurants, delivery staff, advertisements, additional charges, and sensitive audit history.
          </p>
        </div>

        {/* PRD §12.1 Module Navigation */}
        <div className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container p-1 rounded-full border border-light-outline-variant w-fit">
          {(
            [
              ['overview', 'Overview & Charges'],
              ['users', `Users (${accounts.length})`],
              ['restaurants', `Restaurants (${restaurants.length})`],
              ['delivery', `Delivery Boys (${deliveryStaff.length})`],
              ['ads', `Advertisements (${ads.length})`],
              ['audit', `Audit History (${auditLogs.length})`],
            ] as [AdminTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                activeTab === key
                  ? 'bg-light-surface-container-lowest text-light-on-surface'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Overview & Additional Order Charges */}
        {activeTab === 'overview' && (
          <section className="flex flex-col gap-gutter-lg">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Active restaurants</span>
                <span className="font-mono text-mono-lg text-light-primary tabular-nums">
                  {restaurants.filter((r) => r.active).length} / {restaurants.length}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Open group orders</span>
                <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                  {groupOrders.filter((g) => g.status === 'open').length}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Active delivery staff</span>
                <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                  {deliveryStaff.filter((d) => d.active).length}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">Platform fee</span>
                <span className="font-mono text-mono-lg text-light-primary tabular-nums">₹{platformFee}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-lg text-light-on-surface">Additional Order Charges</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Active charge is snapshotted onto new orders at checkout so historical orders are never altered
                  silently (BR-10).
                </p>
                <form onSubmit={handleSaveCharge} className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface">
                      Platform handling fee (INR ₹)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={feeInput}
                      onChange={(e) => setFeeInput(e.target.value)}
                      className="rounded-DEFAULT border border-light-outline-variant px-3.5 py-2 font-mono text-mono-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </label>

                  {chargeSaved && (
                    <div className="rounded-DEFAULT bg-success-container text-on-success-container px-3 py-2 font-body text-body-sm">
                      Platform fee updated to ₹{platformFee} and recorded in Audit History.
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-fit px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
                  >
                    Update active charge
                  </button>
                </form>
              </div>

              <div className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-title-lg text-light-on-surface">Recent Audit Events</h2>
                <ul className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {auditLogs.slice(0, 5).map((log) => (
                    <li key={log.id} className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                      <span>
                        <strong>{log.actor}</strong> {log.action}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                        {log.timestamp}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Tab 2: Users Administration (FR-ADM-01) */}
        {activeTab === 'users' && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, handle, email, or role..."
                className="w-full sm:w-80 rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-4 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
              />
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Account
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Email
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Role
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                  {filteredAccounts.map((acc) => {
                    const isSuspended = acc.status === 'Suspended';
                    return (
                      <tr key={acc.id}>
                        <td className="px-gutter-md py-gutter-sm">
                          {acc.name} (<span className="font-mono text-mono-sm">{acc.identifier}</span>)
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant">
                          {acc.email}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <select
                            aria-label={`Role for ${acc.name}`}
                            value={acc.role}
                            onChange={(e) => updateAccountRole(acc.id, e.target.value as ManagedAccount['role'])}
                            className="rounded-DEFAULT border border-light-outline-variant px-2.5 py-1 font-body text-body-sm"
                          >
                            <option value="Customer">Customer</option>
                            <option value="Restaurant Manager">Restaurant Manager</option>
                            <option value="Delivery Boy">Delivery Boy</option>
                            <option value="Admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              isSuspended
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-success-container text-on-success-container'
                            }`}
                          >
                            {acc.status}
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right">
                          <button
                            type="button"
                            onClick={() => toggleAccountStatus(acc)}
                            className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                          >
                            {isSuspended ? 'Reactivate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: Restaurant Administration (FR-ADM-02) */}
        {activeTab === 'restaurants' && (
          <section className="flex flex-col gap-gutter-lg">
            <form
              onSubmit={handleCreateRestaurant}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end"
            >
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Restaurant name</span>
                <input
                  type="text"
                  required
                  value={restName}
                  onChange={(e) => setRestName(e.target.value)}
                  placeholder="e.g., Library Espresso"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Campus meeting context</span>
                <input
                  type="text"
                  required
                  value={restContext}
                  onChange={(e) => setRestContext(e.target.value)}
                  placeholder="North Wing Gate"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Delivery fee (₹)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={restFee}
                  onChange={(e) => setRestFee(e.target.value)}
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Manager email</span>
                <input
                  type="email"
                  required
                  value={restEmail}
                  onChange={(e) => setRestEmail(e.target.value)}
                  placeholder="mgr@rituals.local"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                />
              </label>
              <button
                type="submit"
                className="md:col-span-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
              >
                Add restaurant
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {restaurants.map((rest) => (
                <article
                  key={rest.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h2 className="font-title text-title-md text-light-on-surface">{rest.name}</h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          rest.active
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-error-container text-light-on-error-container'
                        }`}
                      >
                        {rest.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{rest.meetingContext}</p>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                      {rest.managerEmail} · Delivery ₹{rest.deliveryFee}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleRestaurantStatus(rest.id)}
                    className="w-fit px-4 py-1.5 rounded-full border border-light-outline-variant font-label text-label-sm hover:border-light-primary cursor-pointer"
                  >
                    {rest.active ? 'Deactivate' : 'Activate'}
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Tab 4: Delivery Staff & Dispatch Assignment (FR-ADM-03) */}
        {activeTab === 'delivery' && (
          <section className="flex flex-col gap-gutter-lg">
            <form
              onSubmit={handleCreateDeliveryStaff}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end"
            >
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Delivery boy name</span>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Ramesh Kumar"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Handle</span>
                <input
                  type="text"
                  required
                  value={staffHandle}
                  onChange={(e) => setStaffHandle(e.target.value)}
                  placeholder="@ramesh_del"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="md:col-span-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Login email</span>
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="ramesh@rituals.local"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <button
                type="submit"
                className="md:col-span-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
              >
                Add staff
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-lg text-light-on-surface">Registered Delivery Staff</h2>
                <ul className="divide-y divide-light-outline-variant">
                  {deliveryStaff.map((staff) => (
                    <li key={staff.id} className="py-gutter-sm flex items-center justify-between gap-2">
                      <div>
                        <p className="font-title text-title-md text-light-on-surface">
                          {staff.name} (<span className="font-mono text-mono-sm">{staff.handle}</span>)
                        </p>
                        <span className="font-body text-body-sm text-light-on-surface-variant">{staff.email}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDeliveryStaffStatus(staff.id)}
                        className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                          staff.active
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-error-container text-light-on-error-container'
                        }`}
                      >
                        {staff.active ? 'Active' : 'Inactive'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-lg text-light-on-surface">Ready Orders Dispatch</h2>
                {readyOrders.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    No orders currently waiting in Ready for Pickup status.
                  </p>
                ) : (
                  readyOrders.map((ord) => {
                    const firstActiveStaffId = deliveryStaff.find((s) => s.active)?.id ?? '';
                    const selectedId =
                      assignChoice[ord.id] ?? ord.assignedDeliveryBoyId ?? firstActiveStaffId;
                    return (
                      <div
                        key={ord.id}
                        className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm flex flex-col gap-2"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-mono text-mono-sm text-light-primary">{ord.label}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {ord.meetingPoint}
                          </span>
                        </div>
                        <div className="flex items-center gap-gutter-sm">
                          <select
                            value={selectedId}
                            onChange={(e) => setAssignChoice((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                            className="flex-1 rounded-DEFAULT border border-light-outline-variant px-2.5 py-1.5 font-body text-body-sm"
                          >
                            {deliveryStaff
                              .filter((s) => s.active)
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name} ({s.handle})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!selectedId}
                            onClick={() => assignDeliveryBoyToOrder(ord.id, selectedId)}
                            className="px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-50 cursor-pointer"
                          >
                            Assign
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        {/* Tab 5: Advertisements (FR-ADM-04) */}
        {activeTab === 'ads' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            <form
              onSubmit={handleCreateAd}
              className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">Create Advertisement</h2>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Title</span>
                <input
                  type="text"
                  required
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  placeholder="Evening Smoothie Offer"
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Banner copy</span>
                <input
                  type="text"
                  required
                  value={adSubtitle}
                  onChange={(e) => setAdSubtitle(e.target.value)}
                  placeholder="Fresh Alphonso Mango Smoothie ready until 7 PM."
                  className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Placement</span>
                  <input
                    type="text"
                    value={adPlacement}
                    onChange={(e) => setAdPlacement(e.target.value)}
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Active window</span>
                  <input
                    type="text"
                    value={adWindow}
                    onChange={(e) => setAdWindow(e.target.value)}
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Local ad image (JPG/PNG/WEBP ≤ 2 MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAdImageUpload}
                  className="text-body-sm text-light-on-surface-variant"
                />
              </label>
              {adUploadError && (
                <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                  {adUploadError}
                </div>
              )}
              <button
                type="submit"
                className="w-fit px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Publish ad banner
              </button>
            </form>

            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">Campus Advertisements</h2>
              {ads.map((ad) => (
                <div
                  key={ad.id}
                  className="bg-light-surface-container-low border border-light-outline-variant rounded-DEFAULT p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    {ad.imageUrl && (
                      <img
                        src={resolveMediaUrl(ad.imageUrl)}
                        alt={ad.title}
                        className="w-12 h-12 rounded-DEFAULT object-cover shrink-0 border border-light-outline-variant"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">{ad.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">{ad.subtitle}</p>
                      <span className="font-mono text-[11px] text-light-on-surface-variant">
                        {ad.placement} · {ad.activeWindow} · {ad.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleAd(ad.id)}
                    className="px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:border-light-primary whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ad.active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tab 6: Audit History (FR-ADM-06 & PRD §17) */}
        {activeTab === 'audit' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">Audit History</h2>
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter by actor, action, or target..."
                className="w-full sm:w-72 rounded-full border border-light-outline-variant px-4 py-1.5 font-body text-body-sm focus:border-light-primary focus:outline-none"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Actor</th>
                    <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Target</th>
                    <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Action</th>
                    <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Change</th>
                    <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {filteredAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-gutter-sm py-gutter-sm">
                        <span className="font-medium">{log.actor}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-light-on-surface-variant">({log.actorRole})</span>
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant">
                        {log.target}
                      </td>
                      <td className="px-gutter-sm py-gutter-sm">{log.action}</td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-primary">
                        {log.beforeAfter || '—'}
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-right font-mono text-mono-sm text-light-on-surface-variant">
                        {log.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
