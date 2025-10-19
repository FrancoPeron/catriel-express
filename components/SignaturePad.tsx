import React, { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';

declare global {
  interface Window {
    SignaturePad: any;
  }
}

export interface SignaturePadRef {
    isEmpty: () => boolean;
    toDataURL: () => string | null;
    clear: () => void;
}

const SignaturePadComponent = forwardRef<SignaturePadRef, {}>((props, ref) => {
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
  
  useImperativeHandle(ref, () => ({
    isEmpty: () => signaturePadRef.current?.isEmpty() ?? true,
    toDataURL: () => {
        if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
            return signaturePadRef.current.toDataURL('image/png');
        }
        return null;
    },
    clear: () => {
        if (signaturePadRef.current) {
            signaturePadRef.current.clear();
            signatureDataRef.current = null;
        }
    },
  }));

  const handleClear = useCallback(() => {
    if (signaturePadRef.current) {
      signaturePadRef.current.clear();
      signatureDataRef.current = null; // Also clear the saved data
    }
  }, []);

  return (
    <div className="relative">
      <div className="border border-gray-300 rounded-md w-full h-80 bg-white">
        <canvas ref={canvasRef} className="w-full h-full"></canvas>
      </div>
       <button
            type="button"
            onClick={handleClear}
            className="absolute top-2 right-2 bg-gray-600 bg-opacity-50 text-white rounded-full w-9 h-9 flex items-center justify-center hover:bg-opacity-75 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-400 transition-all duration-300"
            title="Limpiar firma"
            aria-label="Limpiar firma"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
        </button>
    </div>
  );
});

export default React.memo(SignaturePadComponent);
