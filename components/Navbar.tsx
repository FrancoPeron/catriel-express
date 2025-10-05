import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Page } from '../App';

interface NavbarProps {
    currentPage: Page;
    setCurrentPage: (page: Page) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage }) => {
  const { user, logout, isAdmin } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
          <div className="flex items-center gap-4">
             {/* Logo Placeholder */}
            <div className="flex-shrink-0">
                <button onClick={() => setCurrentPage(Page.Dashboard)} className="focus:outline-none">
                    <span className="text-2xl font-bold text-primary-600">Logo</span>
                </button>
            </div>
            <nav className="hidden md:block">
              <div className="flex items-baseline space-x-4">
                <NavLink page={Page.Dashboard}>Encomiendas</NavLink>
                {isAdmin && <NavLink page={Page.Estadisticas}>Estadísticas</NavLink>}
              </div>
            </nav>
          </div>
          <div className="flex items-center">
            <div className="relative" ref={dropdownRef}>
              <button onClick={() => setIsDropdownOpen(!isDropdownOpen)} className="flex items-center gap-3 text-left p-1 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500">
                 <img className="h-9 w-9 rounded-full object-cover" src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName || user?.email}&background=f59e0b&color=fff`} alt="User avatar" />
                 <div className="hidden sm:block">
                    <p className="text-sm font-bold text-gray-800">{user?.displayName || user?.email}</p>
                    <p className="text-xs text-gray-500">{isAdmin ? 'Administrador' : 'Empleado'}</p>
                 </div>
              </button>
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 ring-1 ring-black ring-opacity-5 z-50">
                   {isAdmin && (
                    <button
                        onClick={() => {
                            setCurrentPage(Page.Estadisticas);
                            setIsDropdownOpen(false);
                        }}
                        className="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                        Estadísticas
                    </button>
                  )}
                  <div className="border-t border-gray-100 my-1"></div>
                  <button
                    onClick={() => {
                      logout();
                      setIsDropdownOpen(false);
                    }}
                    className="w-full text-left block px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    Salir
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;