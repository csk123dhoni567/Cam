import React from 'react';
import { Sliders, Eye, Volume2, ShieldCheck, CornerUpRight, RefreshCw, Layers } from 'lucide-react';
import { DetectionSettings } from '../types';

interface ControlsPanelProps {
  settings: DetectionSettings;
  onUpdateSettings: (newSettings: DetectionSettings) => void;
  onResetCounts: () => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  settings,
  onUpdateSettings,
  onResetCounts,
}) => {
  return (
    <div id="controls-panel" className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
        <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
          <Sliders className="w-4 h-4 text-blue-400" /> CCTV & Counting Line Controls
        </h3>
        <button
          id="btn-quick-reset-counts"
          onClick={onResetCounts}
          className="text-xs text-rose-400 hover:text-rose-300 font-medium flex items-center gap-1 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 rounded-lg border border-rose-500/20 transition-all"
        >
          <RefreshCw className="w-3 h-3" /> Reset Counts
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* 1. Line Position Slider */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Counting Line Position</span>
            <span className="text-blue-400 font-mono font-bold">{settings.countingLine.positionPercent}%</span>
          </div>
          <input
            id="slider-line-position"
            type="range"
            min="10"
            max="90"
            value={settings.countingLine.positionPercent}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                countingLine: {
                  ...settings.countingLine,
                  positionPercent: parseInt(e.target.value, 10),
                },
              })
            }
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Left/Top (10%)</span>
            <span>Right/Bottom (90%)</span>
          </div>
        </div>

        {/* 2. Orientation & Direction Invert */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-300 block">Line Orientation</span>
          <div className="flex gap-2">
            <button
              id="btn-orient-vertical"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  countingLine: { ...settings.countingLine, orientation: 'vertical' },
                })
              }
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                settings.countingLine.orientation === 'vertical'
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
            >
              Vertical Line
            </button>
            <button
              id="btn-orient-horizontal"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  countingLine: { ...settings.countingLine, orientation: 'horizontal' },
                })
              }
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                settings.countingLine.orientation === 'horizontal'
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
            >
              Horizontal Line
            </button>
          </div>
        </div>

        {/* 3. Min Detection Confidence */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Min Detection Confidence</span>
            <span className="text-emerald-400 font-mono font-bold">
              {Math.round(settings.minConfidence * 100)}%
            </span>
          </div>
          <input
            id="slider-min-confidence"
            type="range"
            min="20"
            max="80"
            value={settings.minConfidence * 100}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                minConfidence: parseInt(e.target.value, 10) / 100,
              })
            }
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>High Sensitivity (20%)</span>
            <span>Strict (80%)</span>
          </div>
        </div>

        {/* 4. Overlay Visibility Toggles */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-300 block">Overlay Elements</span>
          <div className="flex flex-wrap gap-2">
            <button
              id="btn-toggle-boxes"
              onClick={() =>
                onUpdateSettings({ ...settings, showBoundingBoxes: !settings.showBoundingBoxes })
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                settings.showBoundingBoxes
                  ? 'bg-slate-800 text-blue-400 border-blue-500/40'
                  : 'bg-slate-900 text-slate-500 border-slate-800'
              }`}
            >
              Boxes
            </button>
            <button
              id="btn-toggle-ids"
              onClick={() =>
                onUpdateSettings({ ...settings, showPersonIDs: !settings.showPersonIDs })
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                settings.showPersonIDs
                  ? 'bg-slate-800 text-emerald-400 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-500 border-slate-800'
              }`}
            >
              Track IDs
            </button>
            <button
              id="btn-toggle-trails"
              onClick={() => onUpdateSettings({ ...settings, showTrails: !settings.showTrails })}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                settings.showTrails
                  ? 'bg-slate-800 text-purple-400 border-purple-500/40'
                  : 'bg-slate-900 text-slate-500 border-slate-800'
              }`}
            >
              Trails
            </button>
            <button
              id="btn-toggle-line-visible"
              onClick={() =>
                onUpdateSettings({ ...settings, showCountingLine: !settings.showCountingLine })
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                settings.showCountingLine
                  ? 'bg-slate-800 text-indigo-400 border-indigo-500/40'
                  : 'bg-slate-900 text-slate-500 border-slate-800'
              }`}
            >
              Counting Line
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
