import { useCallback, useEffect, useMemo, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { Calendar, LogOut, ShieldCheck } from 'lucide-react';
import { formatPHP, todayISO } from '../data/defaults.ts';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../lib/firebase.ts';
import {
  checkIsAdminUser,
  ensureAdminRecord,
  fetchAdminDashboardData
} from '../services/firestoreService.ts';
import type {
  AdminUser,
  AvailabilityBlock,
  Booking,
  Customer,
  Dress,
  PaymentRecord,
  SiteSettings
} from '../types/ajie.ts';
import { AdminBookingsTab } from './admin/AdminBookingsTab.tsx';
import { AdminCalendarTab } from './admin/AdminCalendarTab.tsx';
import { AdminInventoryTab } from './admin/AdminInventoryTab.tsx';
import { AdminPaymentsTab } from './admin/AdminPaymentsTab.tsx';
import { AdminSettingsTab } from './admin/AdminSettingsTab.tsx';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  dresses: Dress[];
  dressesExistInDb: boolean;
  blocks: AvailabilityBlock[];
  settings: SiteSettings;
  startAddDress?: boolean;
  onConsumeStartAddDress?: () => void;
  onRefreshPublic: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type AdminTab = 'overview' | 'bookings' | 'inventory' | 'calendar' | 'payments' | 'settings';

export function AdminDashboard({
  user,
  authReady,
  dresses,
  dressesExistInDb,
  blocks,
  settings,
  startAddDress = false,
  onConsumeStartAddDress,
  onRefreshPublic,
  onNotify
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(startAddDress ? 'inventory' : 'overview');
  const [openAddModalTrigger, setOpenAddModalTrigger] = useState(startAddDress);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (startAddDress) {
      setActiveTab('inventory');
      setOpenAddModalTrigger(true);
      onConsumeStartAddDress?.();
    }
  }, [startAddDress, onConsumeStartAddDress]);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [data] = await Promise.all([fetchAdminDashboardData(), onRefreshPublic()]);
      setBookings(data.bookings);
      setCustomers(data.customers);
      setPayments(data.payments);
      setAdmins(data.admins);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoadingData(false);
    }
  }, [onRefreshPublic, onNotify]);

  useEffect(() => {
    let active = true;
    const verifyAndLoad = async () => {
      if (!authReady) return;
      if (!user) {
        setIsAdmin(false);
        return;
      }
      setCheckingRole(true);
      try {
        const authorized = await checkIsAdminUser(user.uid, user.email);
        if (!active) return;
        setIsAdmin(authorized);
        if (authorized) {
          await ensureAdminRecord(user.uid, user.email || '', user.displayName || 'AJIÉ Owner');
          await loadAdminData();
        }
      } finally {
        if (active) setCheckingRole(false);
      }
    };
    void verifyAndLoad();
    return () => {
      active = false;
    };
  }, [authReady, user, loadAdminData]);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (msg.includes('auth/unauthorized-domain')) {
        onNotify(
          'error',
          `Google Sign-In is not authorized for "${window.location.hostname}". Open https://ajie-dress-rental.vercel.app or add "${window.location.hostname}" in Firebase Authentication → Settings → Authorized domains.`
        );
        return;
      }
      onNotify('error', msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdmin(false);
    setBookings([]);
    setCustomers([]);
    setPayments([]);
  };

  const today = todayISO();

  const metrics = useMemo(() => {
    const pendingBookings = bookings.filter((b) => b.status === 'Pending');
    const confirmedBookings = bookings.filter((b) => b.status === 'Confirmed');
    const upcomingPickups = bookings.filter(
      (b) => (b.status === 'Confirmed' || b.status === 'Pending') && b.pickupDate >= today
    );
    const upcomingReturns = bookings.filter(
      (b) => (b.status === 'Picked Up' || b.status === 'Confirmed') && b.returnDate >= today
    );
    const rentalIncome = payments
      .filter(
        (p) =>
          p.status === 'Verified' &&
          (p.paymentType === 'down_payment' || p.paymentType === 'rental_balance')
      )
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const outstandingBalances = bookings
      .filter((b) => b.status !== 'Cancelled' && b.status !== 'Rejected')
      .reduce((sum, b) => sum + Number(b.remainingBalance || 0), 0);

    return {
      totalBookings: bookings.length,
      pendingCount: pendingBookings.length,
      confirmedCount: confirmedBookings.length,
      upcomingPickups,
      upcomingReturns,
      rentalIncome,
      outstandingBalances
    };
  }, [bookings, payments, today]);

  if (!authReady || checkingRole) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-8 py-20 text-center">
        <p className="text-sm text-[#5C4D50]">Verifying atelier administrator session...</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-8 py-20">
        <div className="bg-white border border-[#5B0F1F]/15 p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 mx-auto bg-[#F8F5EF] border border-[#5B0F1F]/15 flex items-center justify-center text-[#5B0F1F]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#9A7544] mb-1">
              Protected Workspace
            </p>
            <h1 className="font-display text-3xl text-[#5B0F1F]">AJIÉ Admin Portal</h1>
          </div>
          <p className="text-sm text-[#5C4D50] leading-relaxed">
            Sign in with your authorized boutique Google account ({BOOTSTRAP_ADMIN_EMAIL}) to
            manage dresses, confirm reservations, verify down payments, and edit site content.
          </p>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full py-3.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#430A16] cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-8 py-20">
        <div className="bg-white border border-[#991B1B]/25 p-8 text-center space-y-4">
          <h1 className="font-display text-3xl text-[#991B1B]">Admin Access Required</h1>
          <p className="text-sm text-[#5C4D50]">
            Signed in as <strong>{user.email}</strong>, which is not listed as an authorized AJIÉ
            administrator. Customer records and booking controls remain private.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-5 py-2.5 border border-[#5B0F1F]/30 text-xs font-medium uppercase tracking-wider text-[#5B0F1F] cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </section>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'bookings', label: `Bookings (${bookings.length})` },
    { id: 'inventory', label: `Dress Inventory (${dresses.length})` },
    { id: 'calendar', label: 'Calendar' },
    { id: 'payments', label: 'Payments' },
    { id: 'settings', label: 'Shop Content & Guide' }
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#5B0F1F]/12 pb-6">
        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#9A7544] font-medium">
            AJIÉ Management Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#5B0F1F]">
            Dashboard
          </h1>
          <p className="text-xs text-[#5C4D50] mt-1">
            Signed in as {user.email} · {admins.length || 1} authorized admin
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#5B0F1F]/25 text-xs font-medium text-[#5B0F1F] hover:bg-white self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-xs font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50] hover:text-[#5B0F1F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loadingData && (
        <p className="text-xs text-[#5C4D50]">Refreshing live database records...</p>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="bg-[#F1ECE3] border border-[#5B0F1F]/15 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="font-display text-2xl text-[#5B0F1F]">
                Quick Boutique Setup: Logo &amp; Dresses Collection
              </p>
              <p className="text-xs sm:text-sm text-[#5C4D50] mt-1">
                Upload your AJIÉ logo under <strong>Boutique Content &amp; Guide</strong>, or add,
                edit, and upload photos for your gowns under <strong>Dress Inventory</strong>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="px-4 py-2.5 border border-[#5B0F1F]/30 bg-white text-[#5B0F1F] text-xs font-medium tracking-wider uppercase cursor-pointer hover:bg-[#F8F5EF]"
              >
                Upload Brand Logo
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('inventory');
                  setOpenAddModalTrigger(true);
                }}
                className="px-4 py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-wider uppercase cursor-pointer hover:bg-[#430A16]"
              >
                + Add New Dress
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="px-4 py-2.5 border border-[#5B0F1F]/30 bg-white text-[#5B0F1F] text-xs font-medium tracking-wider uppercase cursor-pointer hover:bg-[#F8F5EF]"
              >
                Manage Dresses Collection
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Total Bookings</p>
              <p className="font-display text-3xl text-[#221719] tabular-nums mt-1">
                {metrics.totalBookings}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Pending</p>
              <p className="font-display text-3xl text-[#92400E] tabular-nums mt-1">
                {metrics.pendingCount}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Confirmed</p>
              <p className="font-display text-3xl text-[#166534] tabular-nums mt-1">
                {metrics.confirmedCount}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Pickups Ahead</p>
              <p className="font-display text-3xl text-[#5B0F1F] tabular-nums mt-1">
                {metrics.upcomingPickups.length}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Returns Ahead</p>
              <p className="font-display text-3xl text-[#5B0F1F] tabular-nums mt-1">
                {metrics.upcomingReturns.length}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Rental Income</p>
              <p className="font-display text-2xl text-[#5B0F1F] tabular-nums mt-1">
                {formatPHP(metrics.rentalIncome)}
              </p>
            </div>
            <div className="bg-white border border-[#5B0F1F]/12 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Outstanding</p>
              <p className="font-display text-2xl text-[#9A7544] tabular-nums mt-1">
                {formatPHP(metrics.outstandingBalances)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#5B0F1F]/12 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-2xl text-[#5B0F1F]">Upcoming Pickups</h2>
                <Calendar className="w-4 h-4 text-[#9A7544]" />
              </div>
              {metrics.upcomingPickups.length === 0 ? (
                <p className="text-sm text-[#5C4D50]">No upcoming pickups scheduled.</p>
              ) : (
                <ul className="divide-y divide-[#5B0F1F]/10 text-sm">
                  {metrics.upcomingPickups.slice(0, 6).map((b) => (
                    <li key={b.id} className="py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#221719]">
                          {b.customerName} · {b.dressCode}
                        </p>
                        <p className="text-xs text-[#5C4D50] tabular-nums">
                          {b.bookingRef} · Balance {formatPHP(b.remainingBalance)}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#5B0F1F] tabular-nums">
                        {b.pickupDate}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-[#5B0F1F]/12 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-2xl text-[#5B0F1F]">Upcoming Returns</h2>
                <span className="text-xs text-[#5C4D50]">{customers.length} client records</span>
              </div>
              {metrics.upcomingReturns.length === 0 ? (
                <p className="text-sm text-[#5C4D50]">No upcoming returns scheduled.</p>
              ) : (
                <ul className="divide-y divide-[#5B0F1F]/10 text-sm">
                  {metrics.upcomingReturns.slice(0, 6).map((b) => (
                    <li key={b.id} className="py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#221719]">
                          {b.customerName} · {b.dressCode}
                        </p>
                        <p className="text-xs text-[#5C4D50] tabular-nums">
                          {b.bookingRef} · Deposit Held{' '}
                          {formatPHP(b.depositCollected - b.depositRefunded)}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#9A7544] tabular-nums">
                        {b.returnDate}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <AdminBookingsTab
          bookings={bookings}
          payments={payments}
          blocks={blocks}
          settings={settings}
          adminEmail={user.email || ''}
          onRefresh={loadAdminData}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'inventory' && (
        <AdminInventoryTab
          dresses={dresses}
          dressesExistInDb={dressesExistInDb}
          openAddTrigger={openAddModalTrigger}
          onConsumeAddTrigger={() => setOpenAddModalTrigger(false)}
          onRefresh={loadAdminData}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'calendar' && (
        <AdminCalendarTab
          dresses={dresses}
          blocks={blocks}
          bookings={bookings}
          onRefresh={loadAdminData}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'payments' && (
        <AdminPaymentsTab
          payments={payments}
          bookings={bookings}
          blocks={blocks}
          settings={settings}
          adminEmail={user.email || ''}
          onRefresh={loadAdminData}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'settings' && (
        <AdminSettingsTab
          settings={settings}
          onRefresh={loadAdminData}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
