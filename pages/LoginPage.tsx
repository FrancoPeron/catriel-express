import React, { useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';

const LoginPage: React.FC = () => {
  const { login } = useAuth();

  useEffect(() => {
    document.title = 'CE | Ingresar';
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100">
      <div className="p-8 bg-white rounded-xl shadow-xl hover:shadow-2xl max-w-sm w-full text-center transition-[transform,box-shadow] duration-300 ease-in-out will-change-[transform,box-shadow] hover:-translate-y-1 transform-gpu">
        <img src="/public/Logo.svg" alt="Catriel Express" className="mx-auto h-24 w-auto mb-6" />
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Bienvenido a Catriel Express</h1>
        <p className="text-gray-500 mb-8">Inicia sesión para continuar</p>
        <button
          onClick={login}
          className="w-full flex justify-center items-center gap-3 bg-white border border-gray-300 text-gray-700 font-semibold py-3 px-4 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300"
        >
          <svg className="w-6 h-6" viewBox="0 0 48 48"><defs><path id="a" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"/></defs><clipPath id="b"><use xlinkHref="#a" overflow="visible"/></clipPath><path clipPath="url(#b)" fill="#FBBC05" d="M0 37V11l17 13z"/><path clipPath="url(#b)" fill="#EA4335" d="M0 11l17 13 7-6.1L48 14V0H0z"/><path clipPath="url(#b)" fill="#34A853" d="M0 37l30-23 7.9 1L48 0v48H0z"/><path clipPath="url(#b)" fill="#4285F4" d="M48 48L17 24l-4-3 35-10z"/></svg>
          Ingresar con Google
        </button>
      </div>
    </div>
  );
};
{/* FIX: Add default export for the LoginPage component. */}
export default LoginPage;