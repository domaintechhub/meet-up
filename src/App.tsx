import { useEffect, useState } from 'react';
import { BrowseMeetups } from './components/BrowseMeetups';
import { Footer } from './components/Footer';
import { Header, PageView } from './components/Header';
import { HomePage } from './components/HomePage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OpenTablesPage } from './components/OpenTablesPage';
import { PersonDetail } from './components/PersonDetail';
import { PostDetails } from './components/PostDetails';
import { INITIAL_NEIGHBORS, Neighbor, OPEN_TABLES, OpenTable } from './data/neighbors';

export default function App() {
  const [neighbors, setNeighbors] = useState<Neighbor[]>(INITIAL_NEIGHBORS);
  const [openTables, setOpenTables] = useState<OpenTable[]>(OPEN_TABLES);
  const [joinedTableIds, setJoinedTableIds] = useState<string[]>([]);
  const [currentView, setCurrentView] = useState<PageView>('home');
  const [selectedPersonId, setSelectedPersonId] = useState<string>('wanjiku-kamau');
  const [browseNeighborhood, setBrowseNeighborhood] = useState<string>('all');
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);

  const selectedPerson = neighbors.find((n) => n.id === selectedPersonId) || neighbors[0];

  useEffect(() => {
    if (currentView === 'home') {
      document.title = 'ThirdPlace Kenya · Neighborhood Meetups for Coffee, Chai & Walks';
    } else if (currentView === 'browse') {
      document.title = 'ThirdPlace Kenya · Browse People & Meetups';
    } else if (currentView === 'open-tables') {
      document.title = 'ThirdPlace Kenya · Open Tables & Places to Visit';
    } else if (currentView === 'detail') {
      document.title = `ThirdPlace · ${selectedPerson.name}`;
    } else {
      document.title = 'ThirdPlace · Post Your Details';
    }
  }, [currentView, selectedPerson]);

  const navigateHome = () => {
    setIsPostModalOpen(false);
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateBrowse = (neighborhood = 'all') => {
    setIsPostModalOpen(false);
    setBrowseNeighborhood(neighborhood);
    setCurrentView('browse');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateOpenTables = () => {
    setIsPostModalOpen(false);
    setCurrentView('open-tables');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateMyDetails = () => {
    setIsPostModalOpen(false);
    setCurrentView('post');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClickPostYourDetails = () => {
    if (currentView === 'browse') {
      setIsPostModalOpen(true);
    } else {
      navigateMyDetails();
    }
  };

  const handleSelectNeighbor = (person: Neighbor) => {
    setSelectedPersonId(person.id);
    setCurrentView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddNeighbor = (newNeighbor: Neighbor) => {
    setNeighbors((prev) => [newNeighbor, ...prev]);
  };

  const handleToggleJoinTable = (tableId: string) => {
    setJoinedTableIds((prev) =>
      prev.includes(tableId) ? prev.filter((id) => id !== tableId) : [...prev, tableId],
    );
  };

  const handleAddTable = (newTable: OpenTable) => {
    setOpenTables((prev) => [newTable, ...prev]);
    setJoinedTableIds((prev) => [...prev, newTable.id]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <Header
        currentView={currentView}
        onNavigateHome={navigateHome}
        onNavigateBrowse={() => navigateBrowse('all')}
        onNavigateOpenTables={navigateOpenTables}
        onNavigateMyDetails={navigateMyDetails}
        onClickPostYourDetails={handleClickPostYourDetails}
      />

      {currentView === 'home' && (
        <HomePage
          neighbors={neighbors}
          onNavigateBrowse={navigateBrowse}
          onNavigateOpenTables={navigateOpenTables}
          onNavigatePost={navigateMyDetails}
          onSelectNeighbor={handleSelectNeighbor}
        />
      )}

      {currentView === 'browse' && (
        <BrowseMeetups
          neighbors={neighbors}
          initialNeighborhood={browseNeighborhood}
          isPostModalOpen={isPostModalOpen}
          onOpenPostModal={() => setIsPostModalOpen(true)}
          onClosePostModal={() => setIsPostModalOpen(false)}
          onAddNeighbor={handleAddNeighbor}
          onSelectNeighbor={handleSelectNeighbor}
        />
      )}

      {currentView === 'open-tables' && (
        <OpenTablesPage
          tables={openTables}
          joinedTableIds={joinedTableIds}
          neighbors={neighbors}
          onToggleJoinTable={handleToggleJoinTable}
          onAddTable={handleAddTable}
          onSelectNeighbor={handleSelectNeighbor}
        />
      )}

      {currentView === 'detail' && (
        <PersonDetail person={selectedPerson} onBack={() => navigateBrowse('all')} />
      )}

      {currentView === 'post' && (
        <PostDetails onBack={() => navigateBrowse('all')} onPublishNeighbor={handleAddNeighbor} />
      )}

      <Footer />

      <MobileBottomNav
        currentView={currentView}
        onNavigateHome={navigateHome}
        onNavigateBrowse={() => navigateBrowse('all')}
        onNavigateOpenTables={navigateOpenTables}
        onNavigateMyDetails={navigateMyDetails}
      />
    </div>
  );
}
