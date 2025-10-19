import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Page } from '../App';

interface NavbarProps {
    currentPage: Page;
    setCurrentPage: (page: Page) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage }) => {
  const { user, logout, isAdmin, userProfile } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
            setIsUserMenuOpen(false);
        }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
        document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <header className="bg-white shadow-sm sticky top-0 z-40">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
                <button onClick={() => setCurrentPage(Page.Dashboard)} className="focus:outline-none flex items-center justify-center" style={{height: '55px', width: '130px'}}>
                    <img src="/logo.svg" alt="Catriel Express" className="h-full w-full object-contain" onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.onerror = null; // prevent looping
                        target.style.visibility = 'hidden';
                    }} />
                </button>
            </div>
            <nav className="hidden md:flex items-center space-x-6 ml-10">
              <button
                onClick={() => setCurrentPage(Page.Dashboard)}
                className={`px-3 py-2 text-sm font-semibold rounded-md transition-colors ${
                  currentPage === Page.Dashboard
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
                }`}
              >
                Encomiendas
              </button>
              {isAdmin && (
                <button
                  onClick={() => setCurrentPage(Page.Estadisticas)}
                  className={`px-3 py-2 text-sm font-semibold rounded-md transition-colors ${
                    currentPage === Page.Estadisticas
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
                  }`}
                >
                  Estadísticas
                </button>
              )}
            </nav>
          </div>
          
          <div className="flex items-center">
            <div className="relative ml-3" ref={menuRef}>
                <div>
                    <button
                        type="button"
                        onClick={() => setIsUserMenuOpen(prev => !prev)}
                        className="flex items-center text-sm bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                        id="user-menu-button"
                        aria-expanded={isUserMenuOpen}
                        aria-haspopup="true"
                    >
                        <span className="sr-only">Open user menu</span>
                        <img
                            className="h-9 w-9 rounded-full object-cover"
                            src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName}&background=fcd34d&color=1e293b`}
                            alt="User avatar"
                        />
                         <div className="hidden md:flex flex-col items-start ml-2 mr-3">
                            <span className="text-sm font-semibold text-gray-800">{userProfile?.displayName}</span>
                            <span className="text-xs text-gray-500">{userProfile?.role}</span>
                        </div>
                    </button>
                </div>
                {isUserMenuOpen && (
                    <div
                        className="origin-top-right absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 focus:outline-none z-50"
                        role="menu"
                        aria-orientation="vertical"
                        aria-labelledby="user-menu-button"
                    >
                        <div className="py-1" role="none">
                            <div className="px-4 py-3 border-b">
                                <p className="text-sm font-semibold text-gray-800" role="none">{userProfile?.displayName}</p>
                                <p className="text-sm text-gray-500 truncate" role="none">{userProfile?.email}</p>
                            </div>
                            {isAdmin && (
                                <a
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        setCurrentPage(Page.Estadisticas);
                                        setIsUserMenuOpen(false);
                                    }}
                                    className="text-gray-700 block px-4 py-2 text-sm hover:bg-gray-100"
                                    role="menuitem"
                                >
                                    Estadísticas
                                </a>
                            )}
                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    logout();
                                    setIsUserMenuOpen(false);
                                }}
                                className="text-gray-700 block px-4 py-2 text-sm hover:bg-gray-100"
                                role="menuitem"
                            >
                                Salir
                            </a>
                        </div>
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