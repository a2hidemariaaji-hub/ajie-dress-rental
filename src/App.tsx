import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DEFAULT_SITE_SETTINGS, STARTER_DRESSES } from './data/defaults.ts';
import { auth } from './lib/firebase.ts';
import { checkIsAdminUser, fetchAvailabilityBlocks, fetchDresses, fetchSiteSettings } from './services/firestoreService.ts';
import type { AvailabilityBlock, Dress, PageView, SiteSettings } from './types/ajie.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AvailabilityCalendarPage } from './components/AvailabilityCalendarPage.tsx';
import { BookingPage } from './components/BookingPage.tsx';
import { CollectionPage } from './components/CollectionPage.tsx';
import { ContactPage } from './components/ContactPage.tsx';
import { DressDetailPage } from './components/DressDetailPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import { HowToRentPage } from './components/HowToRentPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Toast, type ToastNotice } from './components/Toast.tsx';

export default function App() {
  const [activePage, setActivePage] = useState<PageView>('home');
  const [selectedDressId, setSelectedDressId] = useState<string>('');
  const [preselectedEventDate, setPreselectedEventDate] = useState<string>('');
  const [startAddDress, setStartAddDress] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [dresses, setDresses] = useState<Dress[]>(STARTER_DRESSES);
  const [dressesExistInDb, setDressesExistInDb] = useState(false);
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setNotice({ id: Date.now(), type, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        const ok = await checkIsAdminUser(firebaseUser.uid, firebaseUser.email);
        setIsAdmin(ok);
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  const loadPublicData = useCallback(async () => {
    try {
      const [settingsRes, dressesRes, blocksRes] = await Promise.all([
        fetchSiteSettings(),
        fetchDresses(),
        fetchAvailabilityBlocks()
      ]);
      setSettings(settingsRes.settings);
      setDressesExistInDb(dressesRes.existsInDb);
      setDresses(dressesRes.existsInDb ? dressesRes.dresses : STARTER_DRESSES);
      setBlocks(blocksRes);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Unable to load boutique catalog from database.'
      );
    } finally {
      setLoadingPublic(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const navigate = (page: PageView) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewDress = (dress: Dress) => {
    setSelectedDressId(dress.id);
    navigate('dress-detail');
  };

  const handleBookDress = (dress: Dress, eventDate = '') => {
    setSelectedDressId(dress.id);
    setPreselectedEventDate(eventDate);
    navigate('booking');
  };

  const handleViewCalendar = (dress?: Dress) => {
    if (dress) setSelectedDressId(dress.id);
    navigate('calendar');
  };

  const activeDress =
    dresses.find((d) => d.id === selectedDressId) ||
    dresses.find((d) => d.status !== 'archived') ||
    dresses[0];

  return (
    <ErrorBoundary>
      <div id="ajie-app-shell" className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#221719]">
        <Navbar
          businessName={settings.businessName}
          logoUrl={settings.logoUrl}
          activePage={activePage}
          onNavigate={navigate}
        />

        <main className="flex-1">
          {loadingPublic ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 text-center">
              <p className="font-display text-2xl text-[#5B0F1F]">Preparing AJIÉ Dress Rental...</p>
            </div>
          ) : (
            <>
              {activePage === 'home' && (
                <HomePage
                  settings={settings}
                  dresses={dresses}
                  isAdmin={isAdmin}
                  onRefreshPublic={loadPublicData}
                  onNotify={notify}
                  onNavigate={navigate}
                  onViewDress={handleViewDress}
                  onBookDress={(d) => handleBookDress(d)}
                />
              )}

              {activePage === 'collection' && (
                <CollectionPage
                  dresses={dresses}
                  isAdmin={isAdmin}
                  onAddDress={() => {
                    setStartAddDress(true);
                    navigate('admin');
                  }}
                  onViewDress={handleViewDress}
                  onBookDress={(d) => handleBookDress(d)}
                />
              )}

              {activePage === 'dress-detail' && activeDress && (
                <DressDetailPage
                  dress={activeDress}
                  blocks={blocks}
                  onBack={() => navigate('collection')}
                  onBookNow={(d) => handleBookDress(d)}
                  onViewCalendar={(d) => handleViewCalendar(d)}
                />
              )}

              {activePage === 'calendar' && (
                <AvailabilityCalendarPage
                  dresses={dresses}
                  blocks={blocks}
                  settings={settings}
                  initialDressId={selectedDressId}
                  onBookWithDates={(d, date) => handleBookDress(d, date)}
                />
              )}

              {activePage === 'booking' && (
                <BookingPage
                  dresses={dresses}
                  dressesExistInDb={dressesExistInDb}
                  blocks={blocks}
                  settings={settings}
                  initialDressId={selectedDressId}
                  initialEventDate={preselectedEventDate}
                  onBookingCreated={loadPublicData}
                  onNavigateCalendar={(id) => {
                    if (id) setSelectedDressId(id);
                    navigate('calendar');
                  }}
                  onNotify={notify}
                />
              )}

              {activePage === 'how-to-rent' && (
                <HowToRentPage settings={settings} onNavigate={navigate} />
              )}

              {activePage === 'contact' && (
                <ContactPage settings={settings} onNavigate={navigate} />
              )}

              {activePage === 'admin' && (
                <AdminDashboard
                  user={user}
                  authReady={authReady}
                  dresses={dresses}
                  dressesExistInDb={dressesExistInDb}
                  blocks={blocks}
                  settings={settings}
                  startAddDress={startAddDress}
                  onConsumeStartAddDress={() => setStartAddDress(false)}
                  onRefreshPublic={loadPublicData}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>

        <Footer settings={settings} onNavigate={navigate} />
        <Toast notice={notice} onDismiss={() => setNotice(null)} />
      </div>
    </ErrorBoundary>
  );
}
