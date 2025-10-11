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

export enum Page {
  Dashboard,
  Estadisticas,
}

const App: React.FC = () => {
  const { user, loading, logout } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [internalLoading, setInternalLoading] = useState(true);
  const [authedUser, setAuthedUser] = useState<any | null>(null);

  const [currentPage, setCurrentPage] = useState<Page>(Page.Dashboard);
  const seedAttempted = useRef(false);

  useEffect(() => {
    // This effect runs only when the auth state is determined
    if (!loading) {
      if (user) {
        handleUserProfileCreation(user, ['francomatiasperon@gmail.com'])
          .then(() => getUserProfile(user.uid))
          .then(async (userProfile: UserProfile | null) => {
            if (userProfile && (userProfile.isBlocked || userProfile.isDeleted)) {
              alert('Tu cuenta ha sido bloqueada o eliminada. Contacta a un administrador.');
              await logout();
              setAuthedUser(null);
              setIsAdmin(false);
            } else {
              setAuthedUser(user);
              setIsAdmin(userProfile?.role === 'Admin');
              if (!seedAttempted.current) {
                seedAttempted.current = true;
                // Run seeding in background, don't block UI
                seedDatabase().catch(console.error);
              }
            }
          })
          .catch(async (err) => {
             console.error("Error processing user profile:", err);
             await logout();
          })
          .finally(() => setInternalLoading(false));
      } else {
        setAuthedUser(null);
        setIsAdmin(false);
        setInternalLoading(false);
      }
    }
  }, [user, loading, logout]);


  useEffect(() => {
    // Default to dashboard on load/login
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
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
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
        return <DashboardPage />;
      case Page.Estadisticas:
        if (isAdmin) {
          return <EstadisticasPage />;
        }
        // Redirect to dashboard if not admin
        setCurrentPage(Page.Dashboard);
        return <DashboardPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      <main>
        {renderCurrentPage()}
      </main>
    </div>
  );
};

export default App;