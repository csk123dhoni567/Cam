import React from 'react';
import { X, Settings, Sliders, Palette, Volume2, ShieldCheck, Check } from 'lucide-react';
import { DetectionSettings } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: DetectionSettings;
  onUpdateSettings: (newSettings: DetectionSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  const lineColors = [
    { label: 'Blue', value: '#3b82f6' },
    { label: 'Green', value: '#10b981' },
    { label: 'Purple', value: '#8b5cf6' },
    { label: 'Amber', value: '#f59e0b' },
    { label: 'Cyan', value: '#06b6d4' },
    { label: 'Rose', value: '#f43f5e' },
  ];

  return (
    <div id="modal-settings" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl text-slate-100 overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">System Configuration</h2>
              <p className="text-xs text-slate-400">Counting Line Parameters & Vision Preferences</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          
          {/* 1. Counting Line Color */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-blue-400" /> Counting Line Glow Color
            </label>
            <div className="flex gap-2">
              {lineColors.map((c) => (
                <button
                  key={c.value}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      countingLine: { ...settings.countingLine, color: c.value },
                    })
                  }
                  className="w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110"
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                >
                  {settings.countingLine.color === c.value && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Line Trigger Buffer Sensitivity */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold text-slate-300">
              <span>Crossing Buffer Sensitivity</span>
              <span className="text-blue-400 font-mono font-bold">
                {settings.countingLine.triggerSensitivity || 5} px
              </span>
            </div>
            <input
              type="range"
              min="2"
              max="20"
              value={settings.countingLine.triggerSensitivity || 5}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  countingLine: {
                    ...settings.countingLine,
                    triggerSensitivity: parseInt(e.target.value, 10),
                  },
                })
              }
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Hysteresis boundary around line to prevent false double-counts on noisy frames.
            </p>
          </div>

          {/* 3. Invert IN/OUT Direction */}
          <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
            <div>
              <div className="text-xs font-bold text-slate-200">Invert Direction Mapping</div>
              <div className="text-[11px] text-slate-500">
                Swap Left→Right from IN to OUT (e.g. for reverse doorway orientation)
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.countingLine.invertDirection}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  countingLine: {
                    ...settings.countingLine,
                    invertDirection: e.target.checked,
                  },
                })
              }
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>

          {/* 4. Audio Alert Option */}
          <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-indigo-400" />
              <div>
                <div className="text-xs font-bold text-slate-200">Chime Audio Notification</div>
                <div className="text-[11px] text-slate-500">Play subtle pitch tone when a person crosses</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.soundAlert}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  soundAlert: e.target.checked,
                })
              }
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-950/50 border-t border-slate-800 text-right">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs transition-all"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
