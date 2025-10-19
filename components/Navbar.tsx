import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Page } from '../App';
import Modal from './Modal';

interface NavbarProps {
    currentPage: Page;
    setCurrentPage: (page: Page) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage }) => {
  const { user, logout, isAdmin, userProfile } = useAuth();
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  return (
    <>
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
              <div className="relative ml-3">
                  <div>
                      <button
                          type="button"
                          onClick={() => setIsUserModalOpen(true)}
                          className="flex items-center text-sm bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                          id="user-menu-button"
                          aria-expanded="false"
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
              </div>
            </div>
          </div>
        </div>
      </header>
      <Modal isOpen={isUserModalOpen} onClose={() => setIsUserModalOpen(false)} title="Mi Cuenta">
        <div className="flex flex-col items-center p-6 space-y-4">
            <img
                className="h-24 w-24 rounded-full object-cover shadow-lg"
                src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName}&background=fcd34d&color=1e293b&size=96`}
                alt="User avatar"
            />
            <div className="text-center">
                <h3 className="text-2xl font-bold text-gray-800">{userProfile?.displayName}</h3>
                <p className="text-md text-gray-500">{userProfile?.email}</p>
                <p className="mt-1 text-sm font-semibold text-primary-700">{userProfile?.role}</p>
            </div>
            <div className="w-full pt-4 mt-4 border-t border-gray-200 space-y-3">
                {isAdmin && (
                    <button
                        onClick={() => {
                            setCurrentPage(Page.Estadisticas);
                            setIsUserModalOpen(false);
                        }}
                        className="w-full text-left flex items-center gap-3 px-4 py-3 text-lg font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                        role="menuitem"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                        Estadísticas
                    </button>
                )}
                <button
                    onClick={() => {
                        logout();
                        setIsUserModalOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-4 py-3 text-lg font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    role="menuitem"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                    Salir
                </button>
            </div>
        </div>
      </Modal>
    </>
  );
};

export default Navbar;
