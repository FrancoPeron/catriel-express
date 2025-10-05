import React from 'react';
import { Encomienda } from '../types';

const logoBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASIAAABCCAYAAAB6J3oVAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAAEnQAABJ0Ad5mH3gAAAuASURBVHhe7Z1/aBxlHcd/s1vYhQsDF2s3saQNS5JoaQtpyySlJW35QwsplDDgUxqKEC0hfChEUUoPejG00kIofGgPYymEEDR9ECF5UoJc2tJLX3xQSkvbFj9YWdqV7OLB4O7f4/7cb+5+d2Z3Zmd2d9/fD+ydd+Z3f/N+Mzs73/zODH0fSkQvEV1/RHSKiN4gOjoiuoaI3iO6r//fbyS6VURHidiJ6DwiuoWI/k9EXySiPxfRF0R0HBE9S0QvEN0qoj+JyDsi+ndEPWe6v0VEP7O53YjoG0R0k4i+JaLzRAQAxMeI6EtENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPdV/IyJ6kIj2iOgSEX1LRF8nom8S0TNE9A0R/aeIfrP53YeIXiWi+0T0/4noP4not0T0JSL6KxH9qYheI6ITRLROdL+I/kREN4joDxLRKyL6KRF9gYiuEd3/mQAAiA0R/aeIvktE3ySia0T0PSL6hYj+QkS/JaL/REQPENF/IKLLiOg6Eb1HRN8gogNE9Gki+jkRPUpEvyaibxPRP0lEXySi10X0EyL6PRH9moheJKKvEtEXiOgmEW1ENIuIXiO6Q0SvEd2t+ZcQ0R0i+jER3SOiP9f8LUS0Q0QniOgSEf2ViH5BRM/WfC4RAQAxPXVgAAAAPUlEQVQ4y2NgGAWjYBSMglEwCkYBGgAABwgAAf50LMcAAAAASUVORK5CYII=';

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

  const tableCellStyle = "p-1.5 text-xs border-b border-gray-300";
  const labelCellStyle = `${tableCellStyle} font-bold text-gray-600`;
  const dataCellStyle = `${tableCellStyle} text-gray-800 text-right`;

  return (
    <div id="comprobante-a-imprimir" style={{ width: '210mm', height: '297mm', fontFamily: 'Arial, sans-serif', backgroundColor: 'white', color: '#000', boxSizing: 'border-box' }} className="p-8 flex flex-col">
        {/* Header */}
        <header className="relative w-full h-[120px]">
            <div className="absolute top-0 left-[-32px] w-[500px] h-[120px] bg-gradient-to-r from-yellow-400 to-amber-500 rounded-tr-full"></div>
            <div className="relative flex justify-between items-center h-full z-10">
                <img src={logoBase64} alt="Catriel Expres Logo" className="w-auto h-16 ml-6" />
                <div className="text-right text-xs pr-2 space-y-1">
                    <p><b>Av. Gral. Roca 817, Catriel, Río Negro</b></p>
                    <p>norteexpress@gmail.com</p>
                    <p>+5492995076044</p>
                </div>
            </div>
            <div className="border-b border-gray-300 mt-2"></div>
        </header>

        {/* Main Content */}
        <main className="flex-grow">
            {/* ID and Date */}
            <table className="w-full border-collapse mt-4">
                <tbody>
                    <tr>
                        <td className="w-1/2 border border-gray-300 p-2 text-xs"><b>Numero de Comprobante:</b> {encomienda.numeroComprobante}</td>
                        <td className="w-1/2 border border-gray-300 p-2 text-xs"><b>Fecha:</b> {formatDate(encomienda.fechaCreacion)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Details Table */}
            <table className="w-full border-collapse mt-3">
                 <tbody>
                    <tr>
                        <td className="w-1/2 border border-gray-300 p-2 text-xs"><b>Remitente:</b> {encomienda.remitente}</td>
                        <td className="w-1/2 border border-gray-300 p-2 text-xs"><b>Destino:</b> {encomienda.destinatario}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-xs"><b>R.Domicilio:</b> {encomienda.remitenteDomicilio}</td>
                        <td className="border border-gray-300 p-2 text-xs"><b>D.Domicilio:</b> {encomienda.domicilio}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-xs"><b>Dice Contener:</b> {encomienda.diceContener}</td>
                        <td className="border border-gray-300 p-2 text-xs"><b>Cantidad:</b> {encomienda.cantidad}</td>
                    </tr>
                     <tr>
                        <td className="border border-gray-300 p-2 text-xs"><b>Valor Declarado: $</b> {formatCurrency(encomienda.valorDeclarado)}</td>
                        <td className="border border-gray-300 p-2 text-xs"><b>Contrareembolso: $</b> {formatCurrency(encomienda.contrareembolso)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Payment Table */}
             <table className="w-full border-collapse mt-3">
                <tbody>
                    <tr>
                        <td className="w-1/3 border border-gray-300 p-2 text-xs"><b>Pago en:</b> {encomienda.pagoEn}</td>
                        <td className="w-1/3 border border-gray-300 p-2 text-xs"><b>Abono En:</b> {encomienda.abonoEn}</td>
                        <td className="w-1/3 border border-gray-300 p-2 text-xs"><b>Precio: $</b> {formatCurrency(encomienda.precio)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Disclaimer */}
            <div className="bg-gray-100 p-3 mt-8 text-gray-700 text-[8px] leading-tight rounded-md">
                Declaro que el contenido no infringe la Ley 20216/74 General de Transporte. El valor declarado consignado es el único que se tendrá en cuenta en caso de siniestro. Aceptando que los efectos remitidos tienen el valor mencionado. La empresa no se responsabiliza por embalajes deficientes. No se aceptan reclamos luego de 60 días.
            </div>
        </main>
        
        {/* Footer */}
        <footer className="mt-auto pt-16">
            <div className="flex justify-around items-end">
                <div className="text-center w-1/2">
                    {encomienda.firmaEntrega && <img src={encomienda.firmaEntrega.dataUrl} alt="Firma Entrega" className="mx-auto h-12 w-auto mb-1" />}
                    <div className="border-t border-black w-4/5 mx-auto pt-1">
                        <p className="text-xs">Firma</p>
                        <p className="text-xs mt-4">Aclaracion: {encomienda.firmaEntrega ? encomienda.firmaEntrega.aclaracion : '.......................'}</p>
                    </div>
                </div>
                <div className="text-center w-1/2">
                    {encomienda.firmaRecibo && <img src={encomienda.firmaRecibo.dataUrl} alt="Firma Recibo" className="mx-auto h-12 w-auto mb-1" />}
                    <div className="border-t border-black w-4/5 mx-auto pt-1">
                        <p className="text-xs">Firma</p>
                        <p className="text-xs mt-4">Aclaracion: {encomienda.firmaRecibo ? encomienda.firmaRecibo.aclaracion : '.......................'}</p>
                    </div>
                </div>
            </div>
        </footer>
    </div>
  );
};

export default ComprobanteHTML;