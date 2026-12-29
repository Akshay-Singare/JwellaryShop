import { useEffect, useRef, useState } from 'react';
import { mountBullionScene } from './createBullionScene';
import './Hero3DScene.css';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

export default function Hero3DScene() {
  const canvasRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let dispose = () => {};
    try {
      dispose = mountBullionScene(canvas);
    } catch {
      // Gracefully skip 3D if a device lacks WebGL support
      setTimeout(() => setWebglFailed(true), 0);
    }

    return () => {
      dispose();
    };
  }, []);

  if (webglFailed) return null;

  return (
    <div className="hero-3d-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="hero-3d-canvas" />
      <div className="hero-3d-vignette" />
    </div>
  );
}
