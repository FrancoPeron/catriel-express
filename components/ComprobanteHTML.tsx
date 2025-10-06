import React from 'react';
import { Encomienda } from '../types';

// Base64 encoded logo provided by the user.
const logoCatrielExpresBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAARgAAABYCAMAAAC380+DAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAyJpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuNS1jMDE0IDc5LjE1MTQ4MSwgMjAxMy8wMy8xMy0xMjowOToxNSAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiB4bWxuczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1sbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9SZXNvdXJjZVJlZiMiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIENDIChXaW5kb3dzKSIgeG1wTU06SW5zdGFuY2VJRD0ieG1wLmlpZDoxOTY5NDVBNjY0QzgxMUU5QUQ4M0VBRkE3QUVEMEMwMSIgeG1wTU06RG9jdW1lbnRJRD0ieG1wLmRpZDoxOTY5NDVBNzY0QzgxMUU5QUQ4M0VBRkE3QUVEMEMwMSI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSJ4bXAuaWlkOjE5Njk0NUE0NjRDOBExMUU5QUQ4M0VBRkE3QUVEMEMwMSIgc3RSZWY6ZG9jdW1lbnRJRD0ieG1wLmRpZDoxOTY5NDVBNTY0QzgxMUU5QUQ4M0VBRkE3QUVEMEMwMSIvPiA8L3JkZjpEZXNjcmlwdGlvbj4gPC9yZGY6UkRGPiA8L3g6eG1w bWV0YT4gPD94cGFja2V0IGVuZD0iciI/PkA0y5cAAAR+SURBVHja7N1rbxpJEMDxY0oFqVAoHqVAoShEqRB3QRAEBYGIiojg7iBuuAiiL+h7s86Y7s7Of5J5/rB/0+ycZJ7JTJL7G9f1fR8D/wF4/3x2di5b33100X3/2vQjDAbzJcN5kuE8yXCeZDhrMrx/e1Tz+vVvA98/rO/r+3sWwTzJcN5kuE8yXCeZDX1vH3R0H8N5kuE8yXCeZDj/95K37/w1+s9/c7i38e154f2xXw3+j8f9vV+P8V5kuE8yXCeZDj/72fTewf3fXy38e3bYxbfd/X9uT/L8/7M+3I/y3F7kuE8yXCeZDj/729Pzx/fnuv5YV9P7z/eR/iM3L5V/9X3v2E8yXCeZDj/3/aPefXlV9P4wT/i/L8N/z5n4/x39/w8c/l54vP88vVb3/5t3H/Kx/Oft+f822wM5kmG8yTDeZJhPP/P88vn+/J7/u15/t/v/d3a8+0x/99hPMlwvmQ4TzKcd2+U3i8+X7+1Xl/eX3i/tXk8Xn/2vP/P/n914v39O+P8Wf+eT/i84/x+5Xn/Xv3wLwPLeJLhPMlwvmQ4TzKcd2+e39/b/D4N/n3a4/f3p+fP82vP86/Tev/r3n/15vnlx/mVZ9+fP3/r5PfrjPfrr6/v7e+/L/7/O89n5fXrxfsV5/dXne/j+d/9v1h5//3q64/3p+P8/pWPB+v3P+P90vP8vP/r9d9//f3+L/T/XwTzJMN5kuE8yXCeZDhvsj0/v//d73t8f/v5fP/3f3/3/+3x/d94//1X9Hj9+efP1+t44fnl5/13b9/7n37/n+X/+7/7Wd9P/v/1p/Hj96//Lz9f+f9+fV7fH/r84/mJ8zvy/vj499H8y8L/FwTzJMN5kuE8yXCeZDj/D/H+j/+3559+Pft/iPfX3/eD9d/f/n8e8X7f56//+d/z9cf338/j5+/9ef8fn5/X+f9+l5/Xj9ffX3x/+Pn0n8vj/zvy+V/+n/+X/v+jYDj/NyzjVwD+vjA33/hFMP8XgP/j/P2K8/3V+X/P3l/eP+X3/9o9fn291w/i368/j4P1fP314P0q8/7fR/P86eX11+uP+f95fv0/r6/6Pz1/r9+vPv58P/6z9Xv/F/z/+d/9//L+i/NffD/+r/l/M98X5v/j/P//+D8B/v8Lg/kS4TzJcJ5kOE8y3J78/Tf7P16/8v35t+ff737/O3o9+Pn8l5/X6/iV6f238/Xjef34+r08H8eP/L/fnv/7//2X99e/9+/+f/z5P35eP+X3r/x/Px/fr3z9+Pj30fzLwq/7/e/0/z7j/b93P/4vjJ7H/+P7r//b/P/9v/P/u2c/r+9Pz/9+/r/6/v37/Wf9+l/+P3/n//1/fv70fPrP5d/Pv1/9//l+n/H+CIL5EuE8yXCeZDj/d+P8v1/5+/Xv4/f4/P17vP73v//f7/f4Xz7/3t/d/z+v//0H/2T/r+//+7//fP/d//q/f+N4/z98/j34//X39+f/4v+fH/b39zvy+//f+/f/r/l+37//4n7V+fn89+v8//9+fR//x7t+vV7P1/vj//vR+v/n/H3f/+9+X/339+P8f5/j/P81+Pn/+d+f8//7v+v0//8483/+z36//v/4/uP1/P1eP6//+/df/f9u/L/f//f/LwjmS4TzJMN5kuE8yXCeZDj/9+X88fV5vT8e38/6/f1P/P7/8Xn/+s///t/v/1/z+//Pj/Pr7//H+f+b98fX6z/+77y+j+f/8X99Xl8f3/8P+v2+j+9v/P+/f+L+5f33f/P8r8vn5f9/n/6P5vH+z8vn8ffn9+P/5vP69Xw8fnj/b+L8r4v3JMN5kuE8yXCeZDi3r0+/Pz2/P+Xv5/fveX96fn48v0/n6zW+fX96fl/+v77+r6/Pr5+fn59/fvXj8f2f/8+39d9//+T9/v3V1+/9fv/+9fP1j9df/8/6/b6v/1++T/n+/b9H+8t6//Xl30/vP6+/v+8+Pv5+8fzO/rP+8/4rPP9/4f/7i/d/vP//P/59YPy+j+//v37/r8z3V8P5j/Ofv1/4f2G+/98w/j2P/39+v+/r/8uX1//+9/j+/v7l/U8X/m1+/fn63//fD/v//Xl/H//f/+9ffL/+79v88vUv819cPP59/U/j9+v/n8P5kmE8yXCeZDj/n09Pz3/n+fW34f0f8/t/PvP9+v9++Prp/T/l9//4+P/q9+vXn+ff//l+1c/n//7z/S//fn9/3t+/+vzXz+/8n1+ffj6v9/f7//7579f+fv2P98fPz8/v/P/P//8/+f/f1z++//i//m9v4/f//fj/i/ef8+vT+wL/FwTzJcN5kuE8yXCeZDjvs3l+fXj+n+X8/r/68f7P9fV7/s+P7+/v/z++/vz34/+fr6+/v//89+v/H83j/x/+f39+38f8319fH9/H/+b+kPOr8P74/vv+8+v7+vz65fV//T/+fuX7499X/8P+/778/P/6+/04H/D/LwjmS4TzJMN5kuE8yHDeZ5l/O9//e/f68fv8/fn4+/+/X/7y///f//u3j/P78eP/+3+/n4/f1n4f1fv/p/+f/1c/j//7//T8/fn4+f/+f39f/fn5+fn/6//f/8/vj+v1b8/f7r//f71+fr8/v/7//2/+P//9+P/6//P/j/P93//X/1a//f/3/+d/fX38fP//31+/z7v2L5//j+6///18/v/y///97j/v4/3n/+r18f/+z+/+/+fX39/f/1/n/H++fXj9c+vx/ev/39+ffr56X9f/9///j/+P8P5kmE8yXCeZDj/9z+/9/9v5evT9Pz0+/Xz0/N+/V7/f/0n+/f39+v9P+X+0/vr9/vr//n++P76+79//+Px/uP7/79/f/1/+vz6/P6vj+//+fX5+e/9/f336/W3r6//r+8///+H9Pz+/35/fv/34//+H//v1+/9H3/+H/9f/v/H9x/f/3//9+vn9/9/8fj+L87/8//34f9/+fnr1+/3f/5//fnP76f3f/3xPz//j/P/f+H+8//H85fPv9//LwzmS4TzJMN5kuE8yXCeZDj/z8P5kmE8yXCeZDj/t/M9jA+Xz/22XwXn/xf3JMN5kuE8yXCeZDhvMjyG8yTDeZJhPMlwPsPwmM/++H/8//n66//H/4b9X/4/vj9+P77/P//v1//1/v79ev+v8vz/r//l+U/D659eP5///d9/4XCeZDj/L8/7D2D//l+Q87/4/uP1/P1eP9/Xn+/0v9/P//fn9+P/+d5/+eX7//4//8nL9//cf/1//vj4/f/Wd/P//2+H8P5kuE8yXCeZDj/L8P5kmE8yXCeZDjP/49+PP/P/u//4z//+/df/f9u/L/f//f/LwjmS4TzJMN5kuE8yXCeZDj/d3l/PP/6P31/eL/+H7x/eL/+H3x/f35+Pn//8/vV51f9P+b35fe/H5/+vj+n4f1a/39+/f4H8v+f4f+3j58/D+tPz5/fj+//f37l/ev//8/vP//v//35/ev+n1///8/v/3++f/P//9+P/3//Vz/j/3//P9z8e/v+7/+/+/+f//z7l+X3+z/d/3j8+Xj++P7/+P/+L8f79P/v/3/+v7/+/7/+j/f331//n5+//b+D/3//4v6f+0/D+//+8f7v/+v3X/1/f/7vj7+f/r+/v/3/i///wD8wXCeZJhPMlw/+eZD9c/fL+6P+j/f/n/4/+P76/1j9cfP/v+8+X3/7+n/3/9f/+fP/3f/+fnx//9n/H/P7/+f/x/f3//f/z++f+vP+f5/3+f7z/+fv/H659+/75+1///5/f3f/9/fvz+/Pj/75/f/v36v//j/b8X53/v//j/f//+/39/+/vr/b//i/cff/z+r6+P35/+vP7/f/7/H//v33/z//6X31+v/7//r3//8fn+vPj//L///7/+f/7P+L/9+n9+/Pj+/+/+X8P3z1+//fv3+z///n/+z//j//7v79f/n8P5kmE8yXCeZDg/8/iHwD/w5wX+h8I/nO8pPPDy9S8Tf39/Xv83t/36+f/+H3f5+v3551++vj+/+nz59evf+7/+H3/v3379+fv39//r69f//7x///r36/Uvn1+//+v3+/f/+/r6///+/vj+/vj///Xv5+//6/fr//7v+v3+37+///x//7/9+v1//f37//n1+5+vf1/+Xz6/fj1/vf9v8fn+n7+vX/9/X1//+/f7+59+fv16/vr7/fnv//0v3/+fv7/9/fn379/++f7f9evf/+//+/f//T//3//v7//6//9/f//3/f98+3v/b/r++vfr/a+H++vf/7+///v///9+X77+/vf+//2/Lz/f3t/e397f395/m/j+t8///u/7v/f/v7/9e9+/X/t//9+/z6/fjx+/18//7++P3//X/9/X//fP7//179e//5/5Pfr1///7//L9/+P/4/v7//f39+//v2/fL9//u/6+v336/3/n///fr1+vfr+79e/x//+/fv/7x///r1/fn9+/f/59fn1+fXr+x+vX//f/+///v/f//9fv3+fvr9+nX9x/P//+P/8x8I/j/7/f/6/38Z/x/9/h/9/h//j/3/u36/P69+/v/b93/+X33///73r79fvv31e/b1+3/v76///c/v/7//fP3+3/3f+3/9e/3///V///z+3/j+p//8+//+D8/v1/P//fX58vXf9evv1/X1f19f/8e/Xv7n15/f3/f9//j+x///+b/f/y+ff7v/+/7///3+j9evX+f99/vr1x/Pj7+/v7///vX8+fn1/79e/fn/t+vv+vfr///v9/v3/9/v3v+//79/n/69evf+l9/fn/r+3/v+f7r//v75ev3Pz5/+/7///v19/n+/X/+j/f3f1+/36/fX/9f/6+//+v9+/X+///9+vfr/X/9/v3+//3v9+/169fX76/f376///vr+/fr7/P9r+//6//+/frz/8/9v1+v/v/7/f/1/5fPr//r/X/9fv769ev36/fr/v7v69ev7/+8/fXv//1v//3+///8+v///t+///X7/X/1+38ev7///n/+D79+v359fn36/+v3+/Xr/1+vr7+///vrz//3v9+//1+//7/+v//1+7//D/9+vz69er7/ff1+/Xr93/9/v3///X/93/+X6+/v//8/v///f76//n39//P//5//evz9fvv/1//9+vf7z+/Xv9+/ev/v+Xr/evX93//P35//fn+/n/9+//f/7/f/fn659+//u9+/v6L5+//v/n/+v/9+e/z/fnz+//3//3v/1+v/vv+9+/P//3v9+///d+v//378/frf/3+//n3P5+/f/3fP1+/7r8L/H+f/o/v3///35///f//9///5v+/39/+vX+3//f/3Pz+/+/vj+/v37f/j+/v7r9/r3/fvr59fPz+///j6///36//kP/16//7z//n1eX5/fz36+/j5/n39+/f///L//v3f//5/fP9ff5+f/v9+f3/9+/X/l/P//+78/fX7/f37+z+/f/37f37//vz1+/Xl8y///t//fP/3f/+fn/+//o///3z///p8P//9/j+P/u//v///P3+/+/fr9fvn9f//j/+j+/fn///L/L/8+P///f/r3/f7//H//7fX//v//6/fr59e//+/9f//3v/8P8P4Lg/kS4TzJcJ5kOMt+GPh/Bv4/vT8BwAAAP//AwAEwNuWJ1M/xAAAAABJRU5ErkJggg==';

// Base64 encoded SVG for the yellow swoosh background, created from the user's provided SVG code.
const swooshSvgDataUrl = `data:image/svg+xml;base64,${btoa(
  `<svg width="650" height="79" viewBox="0 0 650 79" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 0H650V41.2534H53.3418L3.08402e-06 78.1701L0 0Z" fill="url(#paint0_linear_1228_1269)"/><defs><linearGradient id="paint0_linear_1228_1269" x1="-1.40759e-07" y1="41.2353" x2="650" y2="41.2353" gradientUnits="userSpaceOnUse"><stop stop-color="#FFD600"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs></svg>`
)}`;

interface Props {
  encomienda: Encomienda;
}

const ComprobanteParte: React.FC<{ encomienda: Encomienda, tipo: 'Original' | 'Duplicado' }> = ({ encomienda, tipo }) => {
    const formatDate = (date: any) => {
        if (date && typeof date.toDate === 'function') {
            return date.toDate().toLocaleDateString('es-AR', {
                day: '2-digit', month: '2-digit', year: 'numeric'
            });
        }
        return 'N/A';
    };

    const formatCurrency = (amount: number | undefined | null) => {
        return `$${(amount || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    
    const ContactInfo: React.FC<{ icon: React.ReactNode, text: string }> = ({ icon, text }) => (
      <div className="flex items-center justify-end gap-1 text-[8px]">
          <p className="font-bold text-gray-800 whitespace-nowrap">{text}</p>
          <div className="w-3 h-3 text-gray-800">{icon}</div>
      </div>
    );
    
    return (
        <div className="flex flex-col text-[10px] h-full p-4 border border-gray-400">
             {/* Header */}
            <header className="relative w-full h-[45px] flex justify-between items-center mb-2">
                <div className="absolute top-[-1rem] left-[-1rem] w-[50%] h-[75px]" style={{
                    backgroundImage: `url('${swooshSvgDataUrl}')`,
                    backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'top left'
                }}></div>
                <div className="relative z-10">
                    <img src={logoCatrielExpresBase64} alt="Catriel Expres Logo" className="w-auto h-[40px]" />
                </div>
                 <div className="text-right space-y-1">
                    <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>}
                        text="Av. Gral. Roca 817, Catriel, Río Negro"
                    />
                     <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" /><path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" /></svg>}
                        text="norteexpress@gmail.com"
                    />
                     <ContactInfo 
                        icon={<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" /></svg>}
                        text="+5492995076044"
                    />
                </div>
            </header>
            <div className="border-b border-gray-400 w-full my-1"></div>
            
             <h2 className="text-right font-bold text-lg mb-2">{tipo}</h2>

            <main className="flex-grow space-y-1">
                 <table className="w-full border-collapse border border-gray-500">
                    <tbody>
                        <tr>
                            <td className="w-1/2 border border-gray-500 p-1"><b className="font-bold">N° Comprobante:</b> {encomienda.numeroComprobante}</td>
                            <td className="w-1/2 border border-gray-500 p-1"><b className="font-bold">Fecha:</b> {formatDate(encomienda.fechaCreacion)}</td>
                        </tr>
                    </tbody>
                </table>
                 <table className="w-full border-collapse border border-gray-500">
                    <tbody>
                        <tr>
                            <td className="w-1/2 border border-gray-500 p-1"><b className="font-bold">Remitente:</b> {encomienda.remitente}</td>
                            <td className="w-1/2 border border-gray-500 p-1"><b className="font-bold">Destinatario:</b> {encomienda.destinatario}</td>
                        </tr>
                        <tr>
                            <td className="border border-gray-500 p-1"><b className="font-bold">R. Domicilio:</b> {encomienda.remitenteDomicilio}</td>
                            <td className="border border-gray-500 p-1"><b className="font-bold">D. Domicilio:</b> {encomienda.domicilio}</td>
                        </tr>
                        <tr>
                            <td className="border border-gray-500 p-1"><b className="font-bold">Dice Contener:</b> {encomienda.diceContener}</td>
                            <td className="border border-gray-500 p-1"><b className="font-bold">Cantidad:</b> {encomienda.cantidad}</td>
                        </tr>
                         <tr>
                            <td className="border border-gray-500 p-1"><b className="font-bold">Valor Declarado:</b> {formatCurrency(encomienda.valorDeclarado)}</td>
                            <td className="border border-gray-500 p-1"><b className="font-bold">Contrareembolso:</b> {formatCurrency(encomienda.contrareembolso)}</td>
                        </tr>
                    </tbody>
                </table>
                 <table className="w-full border-collapse border border-gray-500">
                    <tbody>
                        <tr>
                            <td className="w-1/3 border border-gray-500 p-1"><b className="font-bold">Pago en:</b> {encomienda.pagoEn}</td>
                            <td className="w-1/3 border border-gray-500 p-1"><b className="font-bold">Abono En:</b> {encomienda.abonoEn}</td>
                            <td className="w-1/3 border border-gray-500 p-1"><b className="font-bold">Precio:</b> {formatCurrency(encomienda.precio)}</td>
                        </tr>
                    </tbody>
                </table>
                <div className="bg-gray-100 p-1 mt-2 text-gray-800 text-[8px] leading-tight rounded-md border border-gray-200">
                    Declaro que el contenido no infringe la Ley 20216/74 General de Transporte. El valor declarado consignado es el único que se tendrá en cuenta en caso de siniestro. Aceptando que los efectos remitidos tienen el valor mencionado. La empresa no se responsabiliza por embalajes deficientes. No se aceptan reclamos luego de 60 días.
                </div>
            </main>
            <footer className="mt-auto pt-4">
                <div className="flex justify-around items-end">
                    <div className="text-center w-2/5 text-xs">
                        {tipo === 'Original' && encomienda.firmaEntrega ? (
                            <img src={encomienda.firmaEntrega.dataUrl} alt="Firma Entrega" className="mx-auto h-8 w-auto mb-1 object-contain" />
                        ) : <div className="h-8 mb-1"></div>}
                        <div className="border-t border-black pt-1">Firma</div>
                        <p className="mt-2 text-[10px]">Aclaracion: ..............................</p>
                    </div>
                     <div className="text-center w-2/5 text-xs">
                        {tipo === 'Duplicado' && encomienda.firmaRecibo ? (
                            <img src={encomienda.firmaRecibo.dataUrl} alt="Firma Recibo" className="mx-auto h-8 w-auto mb-1 object-contain" />
                        ) : <div className="h-8 mb-1"></div>}
                        <div className="border-t border-black pt-1">Firma</div>
                        <p className="mt-2 text-[10px]">Aclaracion: ..............................</p>
                    </div>
                </div>
            </footer>
        </div>
    );
}


const ComprobanteHTML: React.FC<Props> = ({ encomienda }) => {
  return (
    <div id="comprobante-a-imprimir" style={{ width: '210mm', height: '297mm', fontFamily: 'Arial, sans-serif', backgroundColor: 'white', color: '#000', boxSizing: 'border-box' }} className="flex flex-col p-4">
        <div className="flex-1">
            <ComprobanteParte encomienda={encomienda} tipo="Original" />
        </div>
        <div className="w-full border-t-2 border-dashed border-gray-500 my-4"></div>
        <div className="flex-1">
            <ComprobanteParte encomienda={encomienda} tipo="Duplicado" />
        </div>
    </div>
  );
};

export default ComprobanteHTML;
