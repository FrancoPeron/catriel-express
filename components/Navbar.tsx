import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Page } from '../App';

interface NavbarProps {
    currentPage: Page;
    setCurrentPage: (page: Page) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage }) => {
  const { user, logout, isAdmin, userProfile } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const NavLink: React.FC<{ page: Page, children: React.ReactNode }> = ({ page, children }) => (
    <a
      href="#"
      onClick={(e) => {
          e.preventDefault();
          setCurrentPage(page);
      }}
      className={`px-3 py-2 text-sm font-semibold rounded-md transition-colors ${
        currentPage === page
          ? 'bg-primary-100 text-primary-700'
          : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
      }`}
    >
      {children}
    </a>
  );

  return (
    <header className="bg-white shadow-sm sticky top-0 z-40">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
                <button onClick={() => setCurrentPage(Page.Dashboard)} className="focus:outline-none flex items-center justify-center" style={{height: '55px', width: '130px'}}>
                    <img src="/Logo.svg" alt="Catriel Express" className="h-full w-full object-contain" onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.onerror = null; // prevent looping
                        target.style.visibility = 'hidden';
                    }} />
                </button>
            </div>
            <nav className="hidden md:flex items-center space-x-6 ml-10">
              <NavLink page={Page.Dashboard}>Encomiendas</NavLink>
              {isAdmin && <NavLink page={Page.Estadisticas}>Estadísticas</NavLink>}
            </nav>
          </div>
          
          <div className="flex items-center">
            <div className="relative ml-3" ref={dropdownRef}>
                <div>
                    <button
                        type="button"
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className="flex items-center text-sm bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                        id="user-menu-button"
                        aria-expanded={isDropdownOpen}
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
                {isDropdownOpen && (
                    <div
                        className="origin-top-right absolute right-0 mt-2 w-48 rounded-md shadow-lg py-1 bg-white ring-1 ring-black ring-opacity-5 focus:outline-none z-50"
                        role="menu"
                        aria-orientation="vertical"
                        aria-labelledby="user-menu-button"
                    >
                        {isAdmin && (
                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setCurrentPage(Page.Estadisticas);
                                    setIsDropdownOpen(false);
                                }}
                                className="block md:hidden px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-100"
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
                                setIsDropdownOpen(false);
                            }}
                            className="block px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50"
                            role="menuitem"
                        >
                            Salir
                        </a>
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