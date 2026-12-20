import { useEffect, useRef, useState } from 'react';
import { ModelStage } from '../model3d/ModelStage';

/**
 * Renders one .glb full-frame with the real viewer so thumbnails match what users see.
 * /dev/model-preview?src=/library-build/heart.glb&yaw=25&pitch=8
 */
export default function ModelPreviewPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const host = hostRef.current;
    const params = new URLSearchParams(window.location.search);
    const src = params.get('src') ?? '';
    if (!host || !/^\/(library-build|models)\/[a-z0-9-]+\.glb$/.test(src)) {
      setState('error');
      return;
    }
    const yaw = (Number(params.get('yaw') ?? 25) * Math.PI) / 180;
    const pitch = (Number(params.get('pitch') ?? 8) * Math.PI) / 180;
    const distance = Number(params.get('distance') ?? 3.5);
    const noop = () => undefined;
    const stage = new ModelStage(host, { onCameraLive: noop, onCameraCommit: noop, onPick: noop, onHover: noop, onContextLost: noop });
    stage.setPixelRatio(2);
    let cancelled = false;
    fetch(src)
      .then((r) => r.arrayBuffer())
      .then((bytes) => stage.load(bytes))
      .then((info) => {
        if (cancelled) return;
        stage.setCamera({
          position: [Math.sin(yaw) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance],
          target: [0, 0, 0],
          zoom: 1,
        });
        const hook = window as unknown as { __preview?: unknown };
        hook.__preview = { info, snapshot: () => stage.snapshot('image/webp', 0.9) };
        setState('ready');
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
      stage.dispose();
    };
  }, []);

  return <div ref={hostRef} className="md-model-preview" data-state={state} data-testid="model-preview" />;
}
