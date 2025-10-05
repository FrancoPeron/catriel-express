
import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { Page } from '../App';

interface NavbarProps {
    currentPage: Page;
    setCurrentPage: (page: Page) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage }) => {
  const { user, logout, isAdmin } = useAuth();

  const NavLink: React.FC<{ page: Page, children: React.ReactNode }> = ({ page, children }) => (
    <button
      onClick={() => setCurrentPage(page)}
      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
        currentPage === page
          ? 'bg-primary-100 text-primary-700'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      {children}
    </button>
  );

  return (
    <header className="bg-white shadow-sm sticky top-0 z-40">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
               <span className="text-2xl font-bold text-primary-600">Encomiendas</span>
            </div>
            <nav className="hidden md:block ml-10">
              <div className="flex items-baseline space-x-4">
                <NavLink page={Page.Dashboard}>Dashboard</NavLink>
                {isAdmin && <NavLink page={Page.Resumen}>Resumen de Cuentas</NavLink>}
              </div>
            </nav>
          </div>
          <div className="flex items-center">
            <span className="text-gray-600 text-sm mr-4 hidden sm:block">{user?.displayName || user?.email}</span>
            <button
              onClick={logout}
              className="bg-red-500 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
            >
              Salir
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;