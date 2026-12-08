import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { loadCustomModelUrl } from './assets/modelStorage';
import { TrainerWorld } from './components/scene/TrainerWorld';
import { HUD } from './components/ui/HUD';
import { ModelsModal } from './components/ui/ModelsModal';
import { SettingsModal } from './components/ui/SettingsModal';
import { useTrainerStore } from './store/useTrainerStore';

export function App() {
  const setCustomModelUrl = useTrainerStore((s) => s.setCustomModelUrl);

  useEffect(() => {
    void loadCustomModelUrl('blackPanther').then((url) => {
      if (url) setCustomModelUrl('blackPanther', url);
    });
    void loadCustomModelUrl('lunaSnow').then((url) => {
      if (url) setCustomModelUrl('lunaSnow', url);
    });
  }, [setCustomModelUrl]);

  return (
    <div className="relative w-full h-full bg-[#07060b] overflow-hidden">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ near: 0.1, far: 160, position: [0, 2.2, 9.7] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <TrainerWorld />
      </Canvas>

      <HUD />
      <SettingsModal />
      <ModelsModal />
    </div>
  );
}

export default App;
