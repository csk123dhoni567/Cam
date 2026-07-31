import React from 'react';
import { ArrowRight, ArrowLeft, Users, Cpu, Activity, ShieldCheck, AlertTriangle } from 'lucide-react';
import { CounterStats } from '../types';

interface StatsOverviewProps {
  stats: CounterStats;
  occupancyLimit?: number;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ stats, occupancyLimit = 50 }) => {
  const isHighOccupancy = stats.occupancy >= occupancyLimit * 0.8;

  return (
    <div id="stats-overview-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-4">
      
      {/* 1. IN COUNT CARD */}
      <div id="card-stat-in" className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-lg shadow-emerald-500/5 group hover:border-emerald-500/50 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400/90 flex items-center gap-1.5">
            <ArrowRight className="w-3.5 h-3.5" /> Entry Count (IN)
          </span>
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-3xl font-extrabold text-white tracking-tight font-mono">{stats.inCount}</span>
          <span className="text-xs text-emerald-400/80 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            Left → Right
          </span>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400 opacity-80" />
      </div>

      {/* 2. OUT COUNT CARD */}
      <div id="card-stat-out" className="bg-slate-900/90 border border-rose-500/30 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-lg shadow-rose-500/5 group hover:border-rose-500/50 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-rose-400/90 flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Exit Count (OUT)
          </span>
          <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <ArrowLeft className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-3xl font-extrabold text-white tracking-tight font-mono">{stats.outCount}</span>
          <span className="text-xs text-rose-400/80 font-medium bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
            Right → Left
          </span>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-500 to-red-400 opacity-80" />
      </div>

      {/* 3. CURRENT OCCUPANCY CARD */}
      <div
        id="card-stat-occupancy"
        className={`bg-slate-900/90 border rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-lg transition-all ${
          isHighOccupancy
            ? 'border-amber-500/50 shadow-amber-500/10'
            : 'border-blue-500/30 shadow-blue-500/5 hover:border-blue-500/50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-400/90 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Live Occupancy
          </span>
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            {isHighOccupancy ? <AlertTriangle className="w-4 h-4 text-amber-400" /> : <Users className="w-4 h-4" />}
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white tracking-tight font-mono">{stats.occupancy}</span>
            <span className="text-xs text-slate-400 font-medium">/ {occupancyLimit} capacity</span>
          </div>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
              isHighOccupancy
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                : 'bg-blue-500/10 text-blue-300 border-blue-500/20'
            }`}
          >
            {isHighOccupancy ? 'High Density' : 'Normal'}
          </span>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500 opacity-80" />
      </div>

      {/* 4. PERFORMANCE & CAMERA STATUS CARD */}
      <div id="card-stat-performance" className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-lg">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" /> Vision Engine
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {stats.cameraStatus}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight font-mono flex items-baseline gap-1">
              {stats.fps} <span className="text-xs font-sans text-slate-400 font-normal">FPS</span>
            </div>
            <div className="text-xs text-slate-400 font-medium mt-0.5">
              {stats.totalDetectionsCurrentFrame} active {stats.totalDetectionsCurrentFrame === 1 ? 'person' : 'people'}
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-1 rounded border border-slate-700/80">
              YOLOv8 + ByteTrack
            </span>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 opacity-80" />
      </div>

    </div>
  );
};
