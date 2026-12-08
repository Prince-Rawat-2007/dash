import { useState } from 'react';
import { Check, RotateCcw, Upload, X } from 'lucide-react';
import {
  clearCustomModel,
  saveCustomModelBlob,
} from '../../assets/modelStorage';
import { useTrainerStore } from '../../store/useTrainerStore';

export function ModelsModal() {
  const activeModal = useTrainerStore((s) => s.activeModal);
  const customModels = useTrainerStore((s) => s.customModels);
  const setActiveModal = useTrainerStore((s) => s.setActiveModal);
  const setCustomModelUrl = useTrainerStore((s) => s.setCustomModelUrl);
  const setModelFlip180 = useTrainerStore((s) => s.setModelFlip180);
  const [statusMsg, setStatusMsg] = useState('');

  if (activeModal !== 'models') return null;

  const handleFile = async (
    hero: 'blackPanther' | 'lunaSnow',
    file: File | undefined
  ) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setStatusMsg('Please upload a .glb or .gltf 3D model file.');
      return;
    }
    const url = await saveCustomModelBlob(hero, file);
    setCustomModelUrl(hero, url);
    setStatusMsg(`Loaded custom ${file.name} and cached locally.`);
  };

  const handleReset = async (hero: 'blackPanther' | 'lunaSnow') => {
    await clearCustomModel(hero);
    setCustomModelUrl(hero, null);
    setStatusMsg('Restored built-in stylized rigged model.');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#0e0b18] border border-purple-500/40 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-purple-500/20">
          <div>
            <h2 className="text-base font-black text-white">
              3D CHARACTER MODELS (.GLB / .GLTF)
            </h2>
            <p className="text-xs text-slate-400">
              Drop in extracted Marvel Rivals .glb models or use the built-in stylized rigs
            </p>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {(
            [
              {
                key: 'blackPanther' as const,
                title: 'Black Panther (Player — 1.85m)',
                url: customModels.blackPanther,
                flip: customModels.blackPantherFlip180,
              },
              {
                key: 'lunaSnow' as const,
                title: 'Luna Snow (Target Bot — 1.78m)',
                url: customModels.lunaSnow,
                flip: customModels.lunaSnowFlip180,
              },
            ] as const
          ).map((slot) => (
            <div
              key={slot.key}
              className="rounded-xl bg-slate-900/75 p-4 border border-white/10 flex items-center justify-between gap-4"
            >
              <div>
                <div className="font-bold text-white text-sm">{slot.title}</div>
                <div className="mt-1 flex items-center gap-3 text-slate-300">
                  {slot.url ? (
                    <span className="text-emerald-300 flex items-center gap-1 font-semibold">
                      <Check className="w-3.5 h-3.5" /> .glb Active ({slot.url.startsWith('/') ? 'public/models' : 'uploaded'})
                    </span>
                  ) : (
                    <span>Built-in Articulated Stylized Rig Active</span>
                  )}
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slot.flip}
                      onChange={(e) => setModelFlip180(slot.key, e.target.checked)}
                    />
                    Flip 180°
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload .glb
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    className="hidden"
                    onChange={(e) => void handleFile(slot.key, e.target.files?.[0])}
                  />
                </label>
                {slot.url && (
                  <button
                    onClick={() => void handleReset(slot.key)}
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Revert to built-in rig"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {statusMsg && (
            <div className="rounded-lg bg-purple-950/60 border border-purple-500/40 px-3 py-2 text-purple-200">
              {statusMsg}
            </div>
          )}

          <div className="rounded-xl bg-slate-950/80 p-3.5 border border-white/10 text-slate-300 space-y-1">
            <div className="font-bold text-purple-300">
              Tip for Extracted Marvel Rivals Models (.psk / .fbx)
            </div>
            <p>
              Import your model into Blender, normalize height to ~1.8m with feet at Z=0
              facing +Y, and export as <code>glTF 2.0 (.glb)</code>. You can also drop{' '}
              <code>black_panther.glb</code> and <code>luna_snow.glb</code> into{' '}
              <code>public/models/</code> for automatic loading.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
