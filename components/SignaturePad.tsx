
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
        <button type="button" onClick={handleClear} className="btn-secondary">Limpiar</button>
        <button type="button" onClick={handleSave} className="btn-primary">Guardar Firma</button>
      </div>
    </div>
  );
};

export default SignaturePadComponent;
