import React, { useState, useEffect, useCallback } from 'react';
import { CameraSource, CounterStats, DetectionSettings, TrackedPerson, CrossingEventLog, AuthUser } from './types';
import { Header } from './components/Header';
import { StatsOverview } from './components/StatsOverview';
import { VideoPlayerCanvas } from './components/VideoPlayerCanvas';
import { ControlsPanel } from './components/ControlsPanel';
import { CameraManagerModal } from './components/CameraManagerModal';
import { SettingsModal } from './components/SettingsModal';
import { AnalyticsModal } from './components/AnalyticsModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { LoginModal } from './components/LoginModal';
import { EventLogTable } from './components/EventLogTable';
import {
  fetchStats,
  fetchCameras,
  fetchLogs,
  updateStatsOnServer,
  resetServerStats,
  logCrossingEvent,
  fetchCurrentUser,
  removeAuthToken,
} from './services/api';

export default function App() {
  const [cameras, setCameras] = useState<CameraSource[]>([]);
  const [activeCamera, setActiveCamera] = useState<CameraSource | null>(null);

  // Auth & Protected Routes State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingProtectedAction, setPendingProtectedAction] = useState<(() => void) | null>(null);

  const [stats, setStats] = useState<CounterStats>({
    inCount: 0,
    outCount: 0,
    occupancy: 0,
    fps: 0,
    cameraStatus: 'Live',
    currentTime: new Date().toLocaleTimeString(),
    totalDetectionsCurrentFrame: 0,
  });

  const [settings, setSettings] = useState<DetectionSettings>({
    minConfidence: 0.45,
    showBoundingBoxes: true,
    showPersonIDs: true,
    showTrails: true,
    showCountingLine: true,
    soundAlert: true,
    targetFPS: 30,
    countingLine: {
      orientation: 'vertical',
      positionPercent: 50,
      color: '#3b82f6',
      lineWidth: 4,
      triggerSensitivity: 5,
      invertDirection: false,
    },
  });

  const [logs, setLogs] = useState<CrossingEventLog[]>([]);

  // Modals state
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  // Check existing JWT session on startup
  useEffect(() => {
    fetchCurrentUser()
      .then((user) => setCurrentUser(user))
      .catch(() => {
        setCurrentUser(null);
      });
  }, []);

  // Protected Action Guard Helper
  const executeProtectedAction = (action: () => void) => {
    if (currentUser) {
      action();
    } else {
      setPendingProtectedAction(() => action);
      setIsAuthModalOpen(true);
    }
  };

  const handleLogout = () => {
    removeAuthToken();
    setCurrentUser(null);
  };

  const handleLoginSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setIsAuthModalOpen(false);
    if (pendingProtectedAction) {
      pendingProtectedAction();
      setPendingProtectedAction(null);
    }
  };

  // Load initial database data on app boot
  const loadInitialData = useCallback(async () => {
    try {
      const [cams, initialStats, initialLogs] = await Promise.all([
        fetchCameras(),
        fetchStats(),
        fetchLogs(50),
      ]);

      setCameras(cams);
      if (cams.length > 0) {
        setActiveCamera(cams[0]);
      }

      setStats((prev) => ({
        ...prev,
        inCount: initialStats.inCount,
        outCount: initialStats.outCount,
        occupancy: Math.max(0, initialStats.inCount - initialStats.outCount),
      }));

      setLogs(initialLogs);
    } catch (err) {
      console.error('Error initializing AI People Counter app data:', err);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle line crossing event detected by computer vision engine
  const handleCrossing = useCallback(
    async (person: TrackedPerson, direction: 'IN' | 'OUT') => {
      setStats((prev) => {
        const newIn = direction === 'IN' ? prev.inCount + 1 : prev.inCount;
        const newOut = direction === 'OUT' ? prev.outCount + 1 : prev.outCount;
        const newOccupancy = Math.max(0, newIn - newOut);

        // Sync with SQLite backend asynchronously
        updateStatsOnServer(newIn, newOut, newOccupancy);

        const cameraName = activeCamera?.name || 'Doorway Cam';
        logCrossingEvent({
          personId: person.id,
          direction,
          confidence: person.confidence,
          cameraName,
          occupancyAfter: newOccupancy,
        });

        // Add to local audit log state
        const newLog: CrossingEventLog = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          personId: person.id,
          direction,
          confidence: person.confidence,
          cameraName,
          occupancyAfter: newOccupancy,
        };

        setLogs((prevLogs) => [newLog, ...prevLogs.slice(0, 49)]);

        return {
          ...prev,
          inCount: newIn,
          outCount: newOut,
          occupancy: newOccupancy,
        };
      });
    },
    [activeCamera]
  );

  // Handle live FPS and active detection updates
  const handleFpsUpdate = useCallback((fps: number, detectionCount: number) => {
    setStats((prev) => ({
      ...prev,
      fps,
      totalDetectionsCurrentFrame: detectionCount,
    }));
  }, []);

  // Protected Reset counts handler
  const handleResetCounts = () => {
    executeProtectedAction(async () => {
      if (window.confirm('Are you sure you want to reset IN, OUT, and Occupancy counts to zero?')) {
        try {
          await resetServerStats();
          setStats((prev) => ({
            ...prev,
            inCount: 0,
            outCount: 0,
            occupancy: 0,
          }));
          setLogs([]);
        } catch (err) {
          console.error('Failed to reset counts:', err);
        }
      }
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-blue-500 selection:text-white">
      
      {/* Top Application Header */}
      <Header
        cameras={cameras}
        activeCamera={activeCamera}
        onSelectCamera={setActiveCamera}
        onOpenAddCamera={() => executeProtectedAction(() => setIsCameraModalOpen(true))}
        onOpenSettings={() => executeProtectedAction(() => setIsSettingsModalOpen(true))}
        onOpenAnalytics={() => setIsAnalyticsModalOpen(true)}
        onOpenAdminPanel={() => executeProtectedAction(() => setIsAdminModalOpen(true))}
        onResetCounts={handleResetCounts}
        soundEnabled={settings.soundAlert}
        onToggleSound={() => setSettings((s) => ({ ...s, soundAlert: !s.soundAlert }))}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-6">
        
        {/* Real-Time Metrics Overview Cards */}
        <StatsOverview stats={stats} />

        {/* Core Vision Stage & Controls Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 my-6">
          
          {/* Left 2 Cols: Live Video Player Canvas */}
          <div className="lg:col-span-2 space-y-4">
            <VideoPlayerCanvas
              camera={activeCamera}
              settings={settings}
              onCrossing={handleCrossing}
              onFpsUpdate={handleFpsUpdate}
              onLinePositionChange={(newPos) =>
                setSettings((s) => ({
                  ...s,
                  countingLine: { ...s.countingLine, positionPercent: newPos },
                }))
              }
            />
          </div>

          {/* Right Col: Quick Controls & Camera Details */}
          <div className="space-y-6">
            <ControlsPanel
              settings={settings}
              onUpdateSettings={(newSettings) => executeProtectedAction(() => setSettings(newSettings))}
              onResetCounts={handleResetCounts}
            />

            {/* Active Camera Feed Summary */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>Active Stream Details</span>
                {currentUser && (
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                    JWT Session Active
                  </span>
                )}
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Stream Name</span>
                  <span className="font-semibold text-slate-200">{activeCamera?.name || 'CCTV Doorway'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Input Source Type</span>
                  <span className="font-mono text-blue-400 font-semibold uppercase">{activeCamera?.type}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Model Architecture</span>
                  <span className="font-mono text-emerald-400 font-semibold">YOLOv8 + ByteTrack</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-400">Current Operator</span>
                  <span className="font-semibold text-slate-200">{currentUser ? currentUser.username : 'Guest (Read Only)'}</span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Real-time Crossing Event Audit Log Table */}
        <EventLogTable logs={logs} />

      </main>

      {/* Auth Modal */}
      <LoginModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingProtectedAction(null);
        }}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Modals */}
      <CameraManagerModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        cameras={cameras}
        activeCamera={activeCamera}
        onSelectCamera={setActiveCamera}
        onRefreshCameras={() => fetchCameras().then(setCameras)}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
      />

      <AnalyticsModal
        isOpen={isAnalyticsModalOpen}
        onClose={() => setIsAnalyticsModalOpen(false)}
      />

      <AdminPanelModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        currentUser={currentUser}
        cameras={cameras}
        onRefreshCameras={() => fetchCameras().then(setCameras)}
        onOpenAddCamera={() => executeProtectedAction(() => setIsCameraModalOpen(true))}
      />

    </div>
  );
}

