
import React, { useRef, useEffect, useCallback } from 'react';

declare global {
  interface Window {
    SignaturePad: any;
  }
}

interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
}

const SignaturePadComponent: React.FC<SignaturePadProps> = ({ onSave }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const signaturePadRef = useRef<any>(null);

  useEffect(() => {
    if (canvasRef.current) {
      // Adjust canvas size to fit container, crucial for signature quality
      const canvas = canvasRef.current;
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      canvas.getContext("2d")?.scale(ratio, ratio);
      
      signaturePadRef.current = new window.SignaturePad(canvas, {
        backgroundColor: 'rgb(255, 255, 255)'
      });
    }

    return () => {
      if (signaturePadRef.current) {
        signaturePadRef.current.off();
      }
    };
  }, []);
  
  const handleClear = useCallback(() => {
    if (signaturePadRef.current) {
      signaturePadRef.current.clear();
    }
  }, []);

  const handleSave = useCallback(() => {
    if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
      const dataUrl = signaturePadRef.current.toDataURL('image/png');
      onSave(dataUrl);
    } else {
      alert("La firma no puede estar vacía.");
    }
  }, [onSave]);

  return (
    <div>
      <div className="border border-gray-300 rounded-md w-full h-64 bg-white">
        <canvas ref={canvasRef} className="w-full h-full"></canvas>
      </div>
      <div className="flex justify-end gap-4 mt-4">
        <button type="button" onClick={handleClear} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-all duration-300">Limpiar</button>
        <button type="button" onClick={handleSave} className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300">Guardar Firma</button>
      </div>
    </div>
  );
};

export default SignaturePadComponent;