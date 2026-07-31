import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, Search, Download, History, ShieldCheck } from 'lucide-react';
import { CrossingEventLog } from '../types';

interface EventLogTableProps {
  logs: CrossingEventLog[];
  onClearLogs?: () => void;
}

export const EventLogTable: React.FC<EventLogTableProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.personId.toString().includes(searchTerm) ||
      log.cameraName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDirection =
      directionFilter === 'ALL' || log.direction === directionFilter;
    return matchesSearch && matchesDirection;
  });

  const exportCSV = () => {
    const headers = ['Timestamp,Person ID,Direction,Confidence,Camera Name,Occupancy After\n'];
    const rows = filteredLogs.map(
      (l) => `${l.timestamp},${l.personId},${l.direction},${(l.confidence * 100).toFixed(0)}%,${l.cameraName},${l.occupancyAfter}`
    );
    const blob = new Blob([headers.concat(rows.join('\n')).join('')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crossing_event_logs_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div id="event-log-container" className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl my-6">
      
      {/* Table Header & Search Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
            Real-Time Crossing Audit Logs
          </h3>
          <span className="text-xs bg-slate-800 text-slate-400 font-mono px-2 py-0.5 rounded-full border border-slate-700">
            {filteredLogs.length} events
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter ID or Cam..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 w-36 sm:w-44"
            />
          </div>

          {/* Direction Filter Pills */}
          <div className="flex bg-slate-950 border border-slate-800 rounded-xl p-0.5 gap-0.5">
            {(['ALL', 'IN', 'OUT'] as const).map((dir) => (
              <button
                key={dir}
                onClick={() => setDirectionFilter(dir)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  directionFilter === dir
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>

          {/* Export CSV Button */}
          <button
            onClick={exportCSV}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-medium transition-all"
            title="Download CSV Log"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">Export</span>
          </button>

        </div>
      </div>

      {/* Log Data Table */}
      <div className="overflow-x-auto max-h-72">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[10px] sticky top-0 z-10">
            <tr>
              <th className="py-2.5 px-3">Timestamp</th>
              <th className="py-2.5 px-3">Person ID</th>
              <th className="py-2.5 px-3">Direction</th>
              <th className="py-2.5 px-3">Confidence</th>
              <th className="py-2.5 px-3">Camera Source</th>
              <th className="py-2.5 px-3 text-right">Occupancy After</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500 italic">
                  No line crossing events logged yet. Stand or walk across the blue counting line!
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3 text-slate-300 font-sans">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-blue-400">#{log.personId}</td>
                  <td className="py-2.5 px-3">
                    {log.direction === 'IN' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold">
                        <ArrowRight className="w-3 h-3" /> ENTRY (IN)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[11px] font-semibold">
                        <ArrowLeft className="w-3 h-3" /> EXIT (OUT)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {(log.confidence * 100).toFixed(0)}%
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 font-sans">{log.cameraName}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-white">
                    {log.occupancyAfter} people
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
};
