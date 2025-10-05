import React from 'react';
import { Encomienda } from '../types';

// SVG del encabezado convertido a Base64 para usar como fondo
const headerSvgBase64 = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjUwIiBoZWlnaHQ9Ijc5IiB2aWV3Qm94PSIwIDAgNjUwIDc5IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0wIDB moderatorsDY1MFY0MS4yNTM0SDUzLjM0MThMMi45NzI1NmUtMDYgNzguMTcwMUwwIDBaIiBmaWxsPSJ1cmwoI3BhaW50MF9saW5lYXJfMTIyOF8xMjY5KSIvPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0icGFpbnQwX2xpbmVhcl8xMjI4XzEyNjkiIHgxPSItMS40MDc1O"-MDciIHkxPSI0MS4yMzUzIiB4Mj0iNjUwIiB5Mj0iNDEuMjM1MyIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPjxzdG9wIHN0b3AtY29sb3I9IiNGRkQ2MDAiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IndoaXRlIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PC9zdmc+';

// Logo de "Catriel Expres" en texto negro
const logoBase64 = 'data:image/png;base64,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';

interface Props {
  encomienda: Encomienda;
}

const ComprobanteHTML: React.FC<Props> = ({ encomienda }) => {
  const formatDate = (date: any) => {
    if (date && typeof date.toDate === 'function') {
      return date.toDate().toLocaleDateString('es-AR');
    }
    return 'N/A';
  };
  
  const formatCurrency = (amount: number) => {
      return amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  
  const ContactInfo: React.FC<{ icon: React.ReactNode, text: string }> = ({ icon, text }) => (
      <div className="flex items-center justify-end gap-2">
          <p className="font-medium">{text}</p>
          <div className="w-4 h-4">{icon}</div>
      </div>
  );

  return (
    <div id="comprobante-a-imprimir" style={{ width: '210mm', height: '297mm', fontFamily: 'Arial, sans-serif', backgroundColor: 'white', color: '#000', boxSizing: 'border-box' }} className="p-12 flex flex-col">
        {/* Header */}
        <header className="relative w-full h-[100px]">
            {/* SVG background shape */}
            <div 
                className="absolute top-[-32px] left-[-48px] w-[110%] h-[120px]"
                style={{
                    backgroundImage: `url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjUwIiBoZWlnaHQ9Ijc5IiB2aWV3Qm94PSIwIDAgNjUwIDc5IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0wIDBINjUwVjQxLjI1MzRINTMuMzQxOEwyLjk3MjU2ZS0wNiA3OC4xNzAxTDAgMFoiIGZpbGw9InVybCgjcGFpbnQwX2xpbmVhcl8xMjI4XzEyNjkpIi8+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJwYWludDBfbGluZWFyXzEyMjhfMTI2OSIgeDE9Ii0xLjQwNzU5ZS0wNyIgeTE9IjQxLjIzNTMiIHgyPSI2NTAiIHkyPSI0MS4yMzUzIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iI0ZGRDYwMCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0id2hpdGUiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48L3N2Zz4=')`,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                }}
            ></div>
            
            {/* Content over the shape */}
            <div className="relative flex justify-between items-center h-full z-10">
                {/* Logo */}
                <img src={logoBase64} alt="Catriel Expres Logo" className="w-auto h-16 ml-2" />
                
                {/* Contact Info */}
                <div className="text-right text-xs pr-2 space-y-1">
                    <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>}
                        text="Av. Gral. Roca 817, Catriel, Río Negro"
                    />
                     <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" /><path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" /></svg>}
                        text="norteexpres@gmail.com"
                    />
                     <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" /></svg>}
                        text="+5492995076044"
                    />
                </div>
            </div>
        </header>
        <div className="border-b-2 border-gray-200 w-full mb-4"></div>

        {/* Main Content */}
        <main className="flex-grow">
            {/* ID and Date */}
            <table className="w-full border-collapse">
                <tbody>
                    <tr>
                        <td className="w-1/2 border border-gray-300 p-2 text-sm"><b>Numero de Comprobante:</b> {encomienda.numeroComprobante}</td>
                        <td className="w-1/2 border border-gray-300 p-2 text-sm"><b>Fecha:</b> {formatDate(encomienda.fechaCreacion)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Details Table */}
            <table className="w-full border-collapse mt-4">
                 <tbody>
                    <tr>
                        <td className="w-1/2 border border-gray-300 p-2 text-sm"><b>Remitente:</b> {encomienda.remitente}</td>
                        <td className="w-1/2 border border-gray-300 p-2 text-sm"><b>Destino:</b> {encomienda.destinatario}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-sm"><b>R.Domicilio:</b> {encomienda.remitenteDomicilio}</td>
                        <td className="border border-gray-300 p-2 text-sm"><b>D.Domicilio:</b> {encomienda.domicilio}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-sm"><b>Dice Contener:</b> {encomienda.diceContener}</td>
                        <td className="border border-gray-300 p-2 text-sm"><b>Cantidad:</b> {encomienda.cantidad}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-sm"><b>Valor Declarado: $</b> {formatCurrency(encomienda.valorDeclarado)}</td>
                        <td className="border border-gray-300 p-2 text-sm"><b>Contrareembolso: $</b> {formatCurrency(encomienda.contrareembolso)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Payment Table */}
             <table className="w-full border-collapse mt-4">
                <tbody>
                    <tr>
                        <td className="w-1/3 border border-gray-300 p-2 text-sm"><b>Pago en:</b> {encomienda.pagoEn}</td>
                        <td className="w-1/3 border border-gray-300 p-2 text-sm"><b>Abono En:</b> {encomienda.abonoEn}</td>
                        <td className="w-1/3 border border-gray-300 p-2 text-sm"><b>Precio: $</b> {formatCurrency(encomienda.precio)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Disclaimer */}
            <div className="bg-gray-100 p-4 mt-10 text-gray-700 text-[10px] leading-tight rounded-md">
                Declaro que el contenido no infringe la Ley 20216/74 General de Transporte. El valor declarado consignado es el único que se tendrá en cuenta en caso de siniestro. Aceptando que los efectos remitidos tienen el valor mencionado. La empresa no se responsabiliza por embalajes deficientes. No se aceptan reclamos luego de 60 días.
            </div>
        </main>
        
        {/* Footer */}
        <footer className="mt-auto pt-20">
            <div className="flex justify-around items-end">
                <div className="text-center w-1/2">
                    {encomienda.firmaEntrega && <img src={encomienda.firmaEntrega.dataUrl} alt="Firma Entrega" className="mx-auto h-12 w-auto mb-1" />}
                    <div className="border-t border-black w-full max-w-[250px] mx-auto pt-1">
                        <p className="text-sm">Firma</p>
                        <p className="text-sm mt-8">Aclaracion: {encomienda.firmaEntrega ? encomienda.firmaEntrega.aclaracion : '................................'}</p>
                    </div>
                </div>
                <div className="text-center w-1/2">
                    {encomienda.firmaRecibo && <img src={encomienda.firmaRecibo.dataUrl} alt="Firma Recibo" className="mx-auto h-12 w-auto mb-1" />}
                    <div className="border-t border-black w-full max-w-[250px] mx-auto pt-1">
                        <p className="text-sm">Firma</p>
                        <p className="text-sm mt-8">Aclaracion: {encomienda.firmaRecibo ? encomienda.firmaRecibo.aclaracion : '................................'}</p>
                    </div>
                </div>
            </div>
        </footer>
    </div>
  );
};

export default ComprobanteHTML;
