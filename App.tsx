import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './hooks/useAuth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EstadisticasPage from './pages/EstadisticasPage';
import Navbar from './components/Navbar';
import Spinner from './components/Spinner';
import { seedDatabase } from './services/seedService';
import { UserProfile } from './types';
import { getUserProfile, handleUserProfileCreation } from './services/userService';
import { syncOfflineChanges } from './services/encomiendaService';

export enum Page {
  Dashboard,
  Estadisticas,
}

const OfflineBanner = () => (
  <div className="bg-red-500 text-white text-center p-2 font-semibold">
    Estás sin conexión. Los cambios se guardarán localmente y se sincronizarán al reconectar.
  </div>
);

const App: React.FC = () => {
  const { user, loading, logout, setUserProfile, isAdmin } = useAuth();
  const [internalLoading, setInternalLoading] = useState(true);
  const [authedUser, setAuthedUser] = useState<any | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  const [currentPage, setCurrentPage] = useState<Page>(Page.Dashboard);
  const seedAttempted = useRef(false);

  const handleSync = async () => {
    if (navigator.onLine) {
        setIsSyncing(true);
        try {
            await syncOfflineChanges();
            // TODO: Add a mechanism to notify children components about the sync completion
            // For now, a simple alert or console log might suffice.
            console.log("Sincronización completada.");
        } catch (error) {
            console.error("Error durante la sincronización:", error);
            alert("Hubo un error al sincronizar los datos. Por favor, recargue la página.");
        } finally {
            setIsSyncing(false);
        }
    }
  };

  useEffect(() => {
    const handleOnline = () => {
        setIsOffline(false);
        handleSync();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Initial sync check on load
    handleSync();

    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      if (user) {
        handleUserProfileCreation(user, ['francomatiasperon@gmail.com'])
          .then(() => getUserProfile(user.uid))
          .then(async (userProfile: UserProfile | null) => {
            if (userProfile && (userProfile.isBlocked || userProfile.isDeleted)) {
              alert('Tu cuenta ha sido bloqueada o eliminada. Contacta a un administrador.');
              await logout();
              setAuthedUser(null);
              setUserProfile(null);
            } else {
              setAuthedUser(user);
              setUserProfile(userProfile);
              if (!seedAttempted.current) {
                seedAttempted.current = true;
                seedDatabase().catch(console.error);
              }
            }
          })
          .catch(async (err) => {
             console.error("Error processing user profile:", err);
             await logout();
             setUserProfile(null);
          })
          .finally(() => setInternalLoading(false));
      } else {
        setAuthedUser(null);
        setUserProfile(null);
        setInternalLoading(false);
      }
    }
  }, [user, loading, logout, setUserProfile]);


  useEffect(() => {
    setCurrentPage(Page.Dashboard);
  }, [authedUser]);

  useEffect(() => {
    switch (currentPage) {
      case Page.Dashboard:
        document.title = 'Catriel Express';
        break;
      case Page.Estadisticas:
        if (isAdmin) {
          document.title = 'CE | Estadísticas';
        }
        break;
      default:
        document.title = 'Catriel Express';
    }
  }, [currentPage, isAdmin]);

  if (loading || internalLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-100">
        <Spinner />
      </div>
    );
  }

  if (!authedUser) {
    return <LoginPage />;
  }

  const renderCurrentPage = () => {
    switch (currentPage) {
      case Page.Dashboard:
        return <DashboardPage isSyncing={isSyncing} />;
      case Page.Estadisticas:
        if (isAdmin) {
          return <EstadisticasPage />;
        }
        setCurrentPage(Page.Dashboard);
        return <DashboardPage isSyncing={isSyncing} />;
      default:
        return <DashboardPage isSyncing={isSyncing}/>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {isOffline && <OfflineBanner />}
      <Navbar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      <main>
        {renderCurrentPage()}
      </main>
    </div>
  );
};

export default App;