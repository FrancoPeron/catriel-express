import React, { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EstadisticasPage from './pages/EstadisticasPage';
import Navbar from './components/Navbar';
import Spinner from './components/Spinner';

export enum Page {
  Dashboard,
  Estadisticas,
}

const App: React.FC = () => {
  const { user, loading, isAdmin } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>(Page.Dashboard);

  useEffect(() => {
    // Default to dashboard on load/login
    setCurrentPage(Page.Dashboard);
  }, [user]);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <Spinner />
      </div>
    );
  }

  if (!user) {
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