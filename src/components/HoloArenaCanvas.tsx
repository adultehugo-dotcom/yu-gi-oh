import { MutableRefObject, useEffect, useRef } from 'react';
import { HoloArenaScene } from '../game/HoloArenaScene';
import { CompanionId, DuelState } from '../game/types';

interface HoloArenaCanvasProps {
  duelState: DuelState;
  cinematicCam?: boolean;
  reducedMotion?: boolean;
  companion?: CompanionId;
  sceneHandleRef?: MutableRefObject<HoloArenaScene | null>;
}

export function HoloArenaCanvas({
  duelState,
  cinematicCam = true,
  reducedMotion = false,
  companion = 'none',
  sceneHandleRef,
}: HoloArenaCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HoloArenaScene | null>(null);
  const initialStateRef = useRef<DuelState>(duelState);

  // Mount Three.js WebGLRenderer once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new HoloArenaScene(el, initialStateRef.current.arenaSkin, companion);
    sceneRef.current = scene;
    if (sceneHandleRef) sceneHandleRef.current = scene;
    scene.syncDuelState(initialStateRef.current);
    scene.start();

    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      scene.dispose();
      sceneRef.current = null;
      if (sceneHandleRef) sceneHandleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.syncDuelState(duelState);
  }, [duelState]);

  useEffect(() => {
    sceneRef.current?.setOptions({ cinematicCam, reducedMotion, companion });
  }, [cinematicCam, reducedMotion, companion]);

  return (
    <div
      ref={containerRef}
      data-testid="holo-arena-canvas"
      className="fixed inset-0 z-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
