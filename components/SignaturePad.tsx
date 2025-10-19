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
  const signatureDataRef = useRef<string | null>(null);

  const resizeCanvas = useCallback(() => {
    if (canvasRef.current && signaturePadRef.current) {
        const canvas = canvasRef.current;
        const signaturePad = signaturePadRef.current;
        
        // Store signature data if it exists before resizing
        if (!signaturePad.isEmpty()) {
          signatureDataRef.current = signaturePad.toDataURL();
        }

        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        const { offsetWidth, offsetHeight } = canvas;

        if (offsetWidth > 0 && offsetHeight > 0) {
            canvas.width = offsetWidth * ratio;
            canvas.height = offsetHeight * ratio;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.scale(ratio, ratio);
            }
            
            // Clear and redraw from saved data
            signaturePad.clear();
            if (signatureDataRef.current) {
                signaturePad.fromDataURL(signatureDataRef.current);
            }
        }
    }
  }, []);

  useEffect(() => {
    if (canvasRef.current) {
      signaturePadRef.current = new window.SignaturePad(canvasRef.current, {
        backgroundColor: 'rgb(255, 255, 255)'
      });

      const timer = setTimeout(resizeCanvas, 150);
      window.addEventListener('resize', resizeCanvas);
      
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', resizeCanvas);
        if (signaturePadRef.current) {
          signaturePadRef.current.off();
        }
      };
    }
  }, [resizeCanvas]);
  
  const handleClear = useCallback(() => {
    if (signaturePadRef.current) {
      signaturePadRef.current.clear();
      signatureDataRef.current = null; // Also clear the saved data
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
      <div className="border border-gray-300 rounded-md w-full h-80 bg-white">
        <canvas ref={canvasRef} className="w-full h-full"></canvas>
      </div>
      <div className="flex justify-end gap-4 mt-4">
        <button type="button" onClick={handleClear} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-all duration-300">Limpiar</button>
        <button type="button" onClick={handleSave} className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300">Guardar Firma</button>
      </div>
    </div>
  );
};

export default React.memo(SignaturePadComponent);