import React, { useState, useEffect } from 'react';
import {
  Camera,
  Clock,
  Activity,
  Settings,
  BarChart2,
  Plus,
  RefreshCw,
  Volume2,
  VolumeX,
  User,
  LogOut,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { CameraSource, AuthUser } from '../types';

interface HeaderProps {
  cameras: CameraSource[];
  activeCamera: CameraSource | null;
  onSelectCamera: (cam: CameraSource) => void;
  onOpenAddCamera: () => void;
  onOpenSettings: () => void;
  onOpenAnalytics: () => void;
  onOpenAdminPanel?: () => void;
  onResetCounts: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentUser: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  cameras,
  activeCamera,
  onSelectCamera,
  onOpenAddCamera,
  onOpenSettings,
  onOpenAnalytics,
  onOpenAdminPanel,
  onResetCounts,
  soundEnabled,
  onToggleSound,
  currentUser,
  onOpenAuth,
  onLogout,
}) => {
  const [time, setTime] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header id="header-main" className="bg-slate-900 border-b border-slate-800 text-slate-100 px-4 lg:px-8 py-3.5 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Brand & Live Status */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Activity className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">AI People Counter</h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                PRO VISION v2.4
              </span>
            </div>
            <p className="text-xs text-slate-400">Doorway CCTV Detection • ByteTrack & YOLO Engine</p>
          </div>
        </div>

        {/* Camera Selector & Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Active Camera Dropdown */}
          <div className="flex items-center bg-slate-800/90 border border-slate-700/80 rounded-lg px-3 py-1.5 gap-2 text-sm text-slate-200">
            <Camera className="w-4 h-4 text-blue-400" />
            <select
              id="camera-selector-dropdown"
              className="bg-transparent text-slate-200 text-sm focus:outline-none cursor-pointer pr-2 font-medium"
              value={activeCamera?.id || ''}
              onChange={(e) => {
                const selected = cameras.find((c) => c.id === e.target.value);
                if (selected) onSelectCamera(selected);
              }}
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id} className="bg-slate-900 text-slate-200">
                  {cam.name} ({cam.type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          {/* Add Camera Button */}
          <button
            id="btn-add-camera-source"
            onClick={onOpenAddCamera}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stream</span>
          </button>

          {/* Analytics Modal Toggle */}
          <button
            id="btn-open-analytics-modal"
            onClick={onOpenAnalytics}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-sm font-medium transition-all"
            title="View Analytics & Charts"
          >
            <BarChart2 className="w-4 h-4 text-indigo-400" />
            <span className="hidden sm:inline">Analytics</span>
          </button>

          {/* Admin Panel Button */}
          {onOpenAdminPanel && (currentUser?.role === 'administrator' || currentUser?.role === 'admin') && (
            <button
              id="btn-open-admin-panel"
              onClick={onOpenAdminPanel}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 rounded-lg text-sm font-semibold transition-all shadow-sm"
              title="Open System Administration Console"
            >
              <ShieldCheck className="w-4 h-4 text-purple-400" />
              <span className="hidden sm:inline">Admin Console</span>
            </button>
          )}

          {/* Settings Toggle */}
          <button
            id="btn-open-settings-modal"
            onClick={onOpenSettings}
            className="p-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-300 hover:text-white rounded-lg border border-slate-700/80 hover:border-blue-500/50 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            title="Configure Line & Model Settings"
          >
            <Settings className="w-4 h-4 hover:rotate-45 transition-transform duration-300" />
          </button>

          {/* Sound Alert Toggle */}
          <button
            id="btn-toggle-sound-alerts"
            onClick={onToggleSound}
            className={`p-2 rounded-lg border transition-all ${
              soundEnabled
                ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title={soundEnabled ? 'Mute Crossing Chime' : 'Enable Crossing Chime'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Reset Counts Button */}
          <button
            id="btn-reset-counter-stats"
            onClick={onResetCounts}
            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg transition-all"
            title="Reset IN/OUT Counts"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Auth / User Profile */}
          {currentUser ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              <div className="flex items-center gap-2 bg-slate-800/90 border border-slate-700 rounded-lg px-2.5 py-1 text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-bold text-slate-200">{currentUser.username}</span>
                <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded uppercase">
                  {currentUser.role}
                </span>
              </div>
              <button
                id="btn-auth-logout"
                onClick={onLogout}
                className="p-1.5 bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 rounded-lg border border-slate-700 transition-colors"
                title="Logout Operator Session"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              id="btn-auth-login"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-all shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </button>
          )}

          {/* Clock Widget */}
          <div className="hidden xl:flex items-center gap-2 pl-3 border-l border-slate-800 text-xs font-mono text-slate-400">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>{time}</span>
          </div>

        </div>

      </div>
    </header>
  );
};

