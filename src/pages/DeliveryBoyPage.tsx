import React, { useMemo, useState } from 'react';
import { PartnerHeader } from '../components/PartnerHeader';
import { useRituals } from '../store/RitualsContext';

export function DeliveryBoyPage() {
  const {
    session,
    deliveryStaff,
    deliveryAssignments,
    updateDeliveryStatus,
    verifyDeliveryOtp,
  } = useRituals();

  const matchedDriver = useMemo(() => {
    const cleanEmail = session.email.toLowerCase();
    return (
      deliveryStaff.find((s) => s.email.toLowerCase() === cleanEmail) ??
      deliveryStaff[0]
    );
  }, [deliveryStaff, session.email]);

  const [selectedDriverId, setSelectedDriverId] = useState<string>(matchedDriver?.id ?? 'staff-vikram');
  const [activeTab, setActiveTab] = useState<'assigned' | 'history'>('assigned');
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, { ok: boolean; message: string }>>({});

  const driverScopedAssignments = useMemo(
    () => deliveryAssignments.filter((d) => d.deliveryBoyId === selectedDriverId),
    [deliveryAssignments, selectedDriverId]
  );

  const activeDeliveries = driverScopedAssignments.filter((d) => d.status !== 'Delivered · OTP Verified');
  const completedDeliveries = driverScopedAssignments.filter((d) => d.status === 'Delivered · OTP Verified');

  const handleStatusStep = (assignmentId: string, nextStatus: 'Picked Up' | 'Out for Delivery') => {
    const res = updateDeliveryStatus(assignmentId, nextStatus);
    setFeedbackMap((prev) => ({ ...prev, [assignmentId]: res }));
  };

  const handleVerify = (e: React.FormEvent, assignmentId: string) => {
    e.preventDefault();
    const res = verifyDeliveryOtp(assignmentId, otpInputs[assignmentId] ?? '');
    setFeedbackMap((prev) => ({ ...prev, [assignmentId]: res }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PartnerHeader
        brandTitle="Rituals · Delivery"
        badgeText={deliveryStaff.find((s) => s.id === selectedDriverId)?.handle}
        email={session.email || 'delivery@rituals.local'}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">Delivery Operations</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              View assignments scoped to your driver account, advance permitted steps, and verify the host&apos;s OTP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {deliveryStaff.length > 1 && (
              <label className="flex items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">Driver account:</span>
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-1.5 font-label text-label-sm focus:border-light-primary focus:outline-none"
                >
                  {deliveryStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.handle})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="flex items-center gap-gutter-xs bg-light-surface-container p-1 rounded-full border border-light-outline-variant">
              <button
                type="button"
                onClick={() => setActiveTab('assigned')}
                className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                  activeTab === 'assigned'
                    ? 'bg-light-surface-container-lowest text-light-on-surface'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Assigned ({activeDeliveries.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-4 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-light-surface-container-lowest text-light-on-surface'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Delivery History ({completedDeliveries.length})
              </button>
            </div>
          </div>
        </div>

        {activeTab === 'assigned' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Active Assignments + Step Updates + OTP Verification */}
            <div className="lg:col-span-8 flex flex-col gap-gutter-md">
              {activeDeliveries.length === 0 ? (
                <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-title-lg text-light-on-surface">No pending assignments</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Orders marked Ready for Pickup and assigned to your account will appear here automatically.
                  </p>
                </section>
              ) : (
                activeDeliveries.map((assignment) => {
                  const feedback = feedbackMap[assignment.id];
                  const isFirstDemo = assignment.id === 'del-219';

                  return (
                    <section
                      key={assignment.id}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <header className="flex items-start justify-between gap-gutter-sm">
                        <div>
                          <span className="font-mono text-mono-sm text-light-primary">
                            Assignment {assignment.code} · {assignment.referenceCode}
                          </span>
                          <h2 className="font-headline text-headline-md text-light-on-surface">
                            {assignment.store} → {assignment.meetingPoint}
                          </h2>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap shrink-0">
                          {assignment.status}
                        </span>
                      </header>

                      <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                        <div>
                          <span className="font-label text-label-sm text-light-on-surface-variant block">
                            Host recipient
                          </span>
                          <span className="font-title text-title-md text-light-on-surface">
                            {assignment.hostName} ({assignment.hostHandle})
                          </span>
                        </div>
                        <div>
                          <span className="font-label text-label-sm text-light-on-surface-variant block">
                            Offline cash to collect
                          </span>
                          <span className="font-mono text-mono-md text-light-primary tabular-nums">
                            ₹{assignment.cashToCollect.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Delivery Details Checklist (PRD §12.1) */}
                      <div>
                        <span className="font-label text-label-sm text-light-on-surface-variant block mb-1">
                          Combined items to hand off
                        </span>
                        <ul className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm flex flex-wrap gap-x-gutter-md gap-y-1 font-body text-body-sm text-light-on-surface">
                          {assignment.itemsSummary.map((itemText, idx) => (
                            <li key={`${itemText}-${idx}`}>• {itemText}</li>
                          ))}
                        </ul>
                      </div>

                      {/* Sequential Status Update Controls (FR-DEL-02) */}
                      {assignment.status !== 'Out for Delivery' ? (
                        <div className="pt-gutter-md border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Advance delivery step in sequence before requesting Host OTP:
                          </span>
                          {assignment.status === 'Assigned' && (
                            <button
                              type="button"
                              onClick={() => handleStatusStep(assignment.id, 'Picked Up')}
                              className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                            >
                              Mark Picked Up from Store
                            </button>
                          )}
                          {assignment.status === 'Picked Up' && (
                            <button
                              type="button"
                              onClick={() => handleStatusStep(assignment.id, 'Out for Delivery')}
                              className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                            >
                              Mark Out for Delivery
                            </button>
                          )}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => handleVerify(e, assignment.id)}
                          className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-md"
                        >
                          <div className="flex flex-col gap-gutter-xs">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor={`otp-input-${assignment.id}`}
                                className="font-label text-label-md text-light-on-surface"
                              >
                                Enter Host Delivery OTP {isFirstDemo ? '(demo host code: 4829)' : `(demo: ${assignment.otp})`}
                              </label>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                Attempts: {assignment.failedAttempts}/3
                              </span>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-gutter-sm">
                              <input
                                id={`otp-input-${assignment.id}`}
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                required
                                disabled={assignment.failedAttempts >= 3}
                                value={otpInputs[assignment.id] ?? ''}
                                onChange={(e) =>
                                  setOtpInputs((prev) => ({ ...prev, [assignment.id]: e.target.value }))
                                }
                                placeholder="4-digit OTP"
                                className="flex-1 rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-4 py-2.5 font-mono text-mono-lg text-light-on-surface tracking-widest tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none disabled:bg-light-surface-container"
                              />
                              <button
                                type="submit"
                                disabled={assignment.failedAttempts >= 3}
                                className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap disabled:opacity-50 cursor-pointer"
                              >
                                Verify &amp; Complete
                              </button>
                            </div>
                          </div>
                        </form>
                      )}

                      {feedback && (
                        <div
                          className={`rounded-DEFAULT px-4 py-3 font-body text-body-sm ${
                            feedback.ok
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-light-error-container text-light-on-error-container'
                          }`}
                        >
                          {feedback.message}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>

            {/* Completed Summary Sidebar */}
            <aside className="lg:col-span-4 bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">Completed Today</h2>
              {completedDeliveries.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">No verified handoffs yet.</p>
              ) : (
                completedDeliveries.map((item) => (
                  <div
                    key={item.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">{item.code}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                        OTP Verified
                      </span>
                    </div>
                    <p className="font-title text-title-md text-light-on-surface">
                      {item.store} → {item.meetingPoint}
                    </p>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {item.completedAtLabel || 'Completed today'} · ₹{item.cashToCollect.toFixed(2)} collected offline
                    </span>
                  </div>
                ))
              )}
            </aside>
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {completedDeliveries.length === 0 ? (
              <div className="md:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                No completed deliveries in your history yet.
              </div>
            ) : (
              completedDeliveries.map((item) => (
                <article
                  key={item.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {item.code} · {item.referenceCode}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                      Delivered · OTP Verified
                    </span>
                  </div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    {item.store} → {item.meetingPoint}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Recipient: {item.hostName} ({item.hostHandle})
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {item.completedAtLabel || 'Completed'} · ₹{item.cashToCollect.toFixed(2)} settled offline
                  </p>
                </article>
              ))
            )}
          </section>
        )}
      </main>
    </div>
  );
}
