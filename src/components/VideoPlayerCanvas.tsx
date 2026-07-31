import React, { useRef, useEffect, useState, useCallback } from 'react';
import { CameraSource, DetectionSettings, TrackedPerson, BoundingBox } from '../types';
import { detectPersonsInVideo, CCTVFeedSimulator } from '../services/detector';
import { ByteTrackerEngine } from '../services/tracker';
import { Play, Pause, RotateCcw, Sliders, Maximize2, ShieldAlert, Video, RefreshCw, Camera } from 'lucide-react';

interface VideoPlayerCanvasProps {
  camera: CameraSource | null;
  settings: DetectionSettings;
  onCrossing: (person: TrackedPerson, direction: 'IN' | 'OUT') => void;
  onFpsUpdate: (fps: number, detectionCount: number) => void;
  onLinePositionChange: (newPercent: number) => void;
}

export const VideoPlayerCanvas: React.FC<VideoPlayerCanvasProps> = ({
  camera,
  settings,
  onCrossing,
  onFpsUpdate,
  onLinePositionChange,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trackerRef = useRef<ByteTrackerEngine>(new ByteTrackerEngine());
  const simulatorRef = useRef<CCTVFeedSimulator>(new CCTVFeedSimulator());

  const [isPlaying, setIsPlaying] = useState(true);
  const [isDraggingLine, setIsDraggingLine] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [useSampleFallback, setUseSampleFallback] = useState(false);
  const [crossAlert, setCrossAlert] = useState<{ direction: 'IN' | 'OUT'; time: number } | null>(null);

  // Multi-camera & device enumeration state
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<'Live' | 'Connecting' | 'Reconnecting' | 'Disconnected' | 'Test Feed'>('Connecting');

  // Enumerate video devices
  useEffect(() => {
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setVideoDevices(videoInputs);
        if (videoInputs.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(videoInputs[0].deviceId);
        }
      }).catch(err => console.warn('Enumerate devices warning:', err));
    }
  }, []);

  // Flip camera function
  const handleFlipCamera = () => {
    if (videoDevices.length <= 1) return;
    const newFacingMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(newFacingMode);

    // If multiple device IDs, cycle to next device ID
    if (videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
      const nextIdx = (currentIdx + 1) % videoDevices.length;
      setSelectedDeviceId(videoDevices[nextIdx].deviceId);
    }
  };

  // FPS calculation refs
  const frameCountRef = useRef(0);
  const lastFpsTimeRef = useRef(performance.now());
  const animFrameIdRef = useRef<number | null>(null);

  // Play crossing audio chime using Web Audio API
  const playChime = useCallback((direction: 'IN' | 'OUT') => {
    if (!settings.soundAlert) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(direction === 'IN' ? 880 : 440, ctx.currentTime); // A5 for IN, A4 for OUT
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }, [settings.soundAlert]);

  // Handle stream initialization for Webcam, USB, Video, RTSP or Sample
  useEffect(() => {
    setStreamError(null);
    trackerRef.current.reset();

    let mediaStream: MediaStream | null = null;

    async function setupSource() {
      if (!camera) return;

      if ((camera.type === 'webcam' || camera.type === 'usb') && !useSampleFallback) {
        try {
          setCameraStatus('Connecting');
          const videoConstraint: MediaTrackConstraints = selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } };

          const constraints: MediaStreamConstraints = { video: videoConstraint };
          mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
          
          if (videoRef.current) {
            videoRef.current.srcObject = mediaStream;
            videoRef.current.play().catch((e) => console.warn('Play error:', e));
          }
          setCameraStatus('Live');
        } catch (err: any) {
          console.warn('Camera access notice:', err?.message || err);
          setCameraStatus('Disconnected');
          const isDenied =
            err.name === 'NotAllowedError' ||
            err.name === 'PermissionDeniedError' ||
            (err.message && err.message.toLowerCase().includes('permission'));

          setStreamError(
            isDenied
              ? 'Camera permission was restricted or denied on your browser/device. You can use the Sample CCTV Test Feed below to test line counting and detection.'
              : `Unable to connect to camera device (${err?.message || 'Access denied'}).`
          );
        }
      } else {
        // Video file, sample video, or fallback simulated stream
        if (videoRef.current) {
          setCameraStatus(useSampleFallback ? 'Test Feed' : 'Live');
          videoRef.current.srcObject = null;
          const src =
            camera.type === 'sample' || useSampleFallback
              ? 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
              : camera.url || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
          videoRef.current.src = src;
          videoRef.current.loop = true;
          videoRef.current.muted = true;
          videoRef.current.play().catch((err) => {
            console.warn('Auto play video warning:', err);
          });
        }
      }
    }

    setupSource();

    return () => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [camera, useSampleFallback, facingMode, selectedDeviceId]);

  // Main render & tracking loop
  useEffect(() => {
    let active = true;

    async function processFrame() {
      if (!active) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (canvas && containerRef.current) {
        // Sync canvas size with video container
        const width = containerRef.current.clientWidth || 640;
        const height = containerRef.current.clientHeight || 480;

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, width, height);

          let detections: Array<{ bbox: BoundingBox; confidence: number }> = [];

          if (video && video.readyState >= 2 && !video.paused) {
            // Run real browser TF.js COCO-SSD detection
            detections = await detectPersonsInVideo(video, settings.minConfidence);
          } else {
            // Simulated CCTV detection feed when video paused or sample fallback
            detections = simulatorRef.current.getNextFrameDetections(width, height);
          }

          // Update ByteTrack algorithm
          const trackedPersons = trackerRef.current.update(
            detections,
            width,
            height,
            settings.countingLine,
            (person, dir) => {
              playChime(dir);
              setCrossAlert({ direction: dir, time: Date.now() });
              onCrossing(person, dir);
            }
          );

          // Render computer vision overlay onto Canvas
          renderOverlayCanvas(ctx, width, height, trackedPersons, settings);

          // Update FPS & detection stats
          frameCountRef.current++;
          const now = performance.now();
          if (now - lastFpsTimeRef.current >= 1000) {
            const calculatedFps = Math.round((frameCountRef.current * 1000) / (now - lastFpsTimeRef.current));
            onFpsUpdate(calculatedFps, trackedPersons.length);
            frameCountRef.current = 0;
            lastFpsTimeRef.current = now;
          }
        }
      }

      if (isPlaying) {
        animFrameIdRef.current = requestAnimationFrame(processFrame);
      }
    }

    if (isPlaying) {
      animFrameIdRef.current = requestAnimationFrame(processFrame);
    }

    return () => {
      active = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isPlaying, settings, onCrossing, onFpsUpdate, playChime]);

  // Canvas rendering helper function
  const renderOverlayCanvas = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    trackedPersons: TrackedPerson[],
    setts: DetectionSettings
  ) => {
    const isVertical = setts.countingLine.orientation === 'vertical';
    const linePos = setts.countingLine.positionPercent / 100;
    const lineColor = setts.countingLine.color || '#3b82f6';

    // 1. Draw Counting Line
    if (setts.showCountingLine) {
      ctx.save();
      ctx.lineWidth = setts.countingLine.lineWidth || 4;
      ctx.strokeStyle = lineColor;
      ctx.shadowColor = lineColor;
      ctx.shadowBlur = 12;

      if (isVertical) {
        const lineX = width * linePos;
        ctx.beginPath();
        ctx.moveTo(lineX, 0);
        ctx.lineTo(lineX, height);
        ctx.stroke();

        // Direction indicators along line
        ctx.fillStyle = '#10b981'; // Green for IN
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('IN →', lineX + 8, 30);

        ctx.fillStyle = '#f43f5e'; // Red for OUT
        ctx.fillText('← OUT', lineX - 48, 30);

        // Draw draggable line handle at center
        ctx.fillStyle = lineColor;
        ctx.beginPath();
        ctx.arc(lineX, height / 2, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        const lineY = height * linePos;
        ctx.beginPath();
        ctx.moveTo(0, lineY);
        ctx.lineTo(width, lineY);
        ctx.stroke();

        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('IN ↓', 20, lineY + 18);

        ctx.fillStyle = '#f43f5e';
        ctx.fillText('↑ OUT', 20, lineY - 10);

        ctx.fillStyle = lineColor;
        ctx.beginPath();
        ctx.arc(width / 2, lineY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Draw Tracked Persons Bounding Boxes, IDs, and Movement Trails
    for (const p of trackedPersons) {
      // Draw Trajectory Trails
      if (setts.showTrails && p.history.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.6;

        ctx.moveTo(p.history[0].x, p.history[0].y);
        for (let i = 1; i < p.history.length; i++) {
          ctx.lineTo(p.history[i].x, p.history[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw Bounding Box
      if (setts.showBoundingBoxes) {
        ctx.save();
        ctx.strokeStyle = p.counted ? '#10b981' : p.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(p.bbox.x, p.bbox.y, p.bbox.width, p.bbox.height);

        // Draw Track ID Badge
        if (setts.showPersonIDs) {
          const label = `ID #${p.id} (${Math.round(p.confidence * 100)}%)`;
          ctx.font = 'bold 11px monospace';
          const textWidth = ctx.measureText(label).width;

          // Label background
          ctx.fillStyle = p.counted ? 'rgba(16, 185, 129, 0.9)' : 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(p.bbox.x, Math.max(0, p.bbox.y - 20), textWidth + 12, 20);

          // Label text
          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, p.bbox.x + 6, Math.max(14, p.bbox.y - 6));
        }

        // Centroid point
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.center.x, p.center.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  // Drag line position handler on canvas click
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    setIsDraggingLine(true);
    updateLinePositionFromMouse(e);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDraggingLine) {
      updateLinePositionFromMouse(e);
    }
  };

  const handleCanvasMouseUp = () => {
    setIsDraggingLine(false);
  };

  const updateLinePositionFromMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const isVertical = settings.countingLine.orientation === 'vertical';

    if (isVertical) {
      const mouseX = e.clientX - rect.left;
      const percent = Math.min(95, Math.max(5, Math.round((mouseX / rect.width) * 100)));
      onLinePositionChange(percent);
    } else {
      const mouseY = e.clientY - rect.top;
      const percent = Math.min(95, Math.max(5, Math.round((mouseY / rect.height) * 100)));
      onLinePositionChange(percent);
    }
  };

  // Auto clear crossing alert ring after 1.5 seconds
  useEffect(() => {
    if (crossAlert) {
      const timer = setTimeout(() => setCrossAlert(null), 1500);
      return () => clearTimeout(timer);
    }
  }, [crossAlert]);

  return (
    <div
      id="video-player-container"
      ref={containerRef}
      className={`relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-800/80 shadow-2xl flex items-center justify-center group transition-all duration-300 ${
        crossAlert?.direction === 'IN'
          ? 'ring-4 ring-emerald-500/60 shadow-emerald-500/20'
          : crossAlert?.direction === 'OUT'
          ? 'ring-4 ring-rose-500/60 shadow-rose-500/20'
          : 'hover:border-slate-700/80'
      }`}
    >
      {/* Stream Error Alert */}
      {streamError && !useSampleFallback && (
        <div className="absolute inset-0 bg-slate-950/95 z-20 flex flex-col items-center justify-center p-6 text-center">
          <ShieldAlert className="w-12 h-12 text-rose-500 mb-3 animate-bounce" />
          <h3 className="text-lg font-bold text-white mb-1">Camera Stream Unavailable</h3>
          <p className="text-sm text-slate-400 max-w-md mb-5">{streamError}</p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                setStreamError(null);
                setUseSampleFallback(true);
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg shadow-lg flex items-center gap-2 transition-all cursor-pointer"
            >
              <Video className="w-4 h-4" />
              Switch to Sample CCTV Feed (Test Mode)
            </button>
            <button
              onClick={() => {
                setStreamError(null);
                setUseSampleFallback(false);
              }}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-medium text-xs rounded-lg border border-slate-700 flex items-center gap-2 transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Retry Camera Permission
            </button>
          </div>
        </div>
      )}

      {/* Video Source Element */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        playsInline
        muted
        crossOrigin="anonymous"
      />

      {/* Overlaid Computer Vision Canvas */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full z-10 ${
          settings.countingLine.orientation === 'vertical' ? 'cursor-col-resize' : 'cursor-row-resize'
        }`}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
      />

      {/* Line Crossing Visual Flash Alert */}
      {crossAlert && (
        <div
          className={`absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg backdrop-blur-md animate-bounce flex items-center gap-2 ${
            crossAlert.direction === 'IN'
              ? 'bg-emerald-500/90 text-white border border-emerald-400'
              : 'bg-rose-500/90 text-white border border-rose-400'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
          {crossAlert.direction === 'IN' ? 'Person Entry Detected (IN +1)' : 'Person Exit Detected (OUT +1)'}
        </div>
      )}

      {/* Video Control Bar Overlay */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between bg-slate-900/85 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-800 opacity-90 group-hover:opacity-100 transition-opacity gap-2">
        <div className="flex items-center gap-2.5">
          <button
            id="btn-play-pause-stream"
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-1.5 text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          {/* Camera Status Badge */}
          <div
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
              cameraStatus === 'Live'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : cameraStatus === 'Connecting'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : cameraStatus === 'Reconnecting'
                ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                : cameraStatus === 'Test Feed'
                ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                cameraStatus === 'Live'
                  ? 'bg-emerald-400 animate-pulse'
                  : cameraStatus === 'Connecting' || cameraStatus === 'Reconnecting'
                  ? 'bg-amber-400 animate-ping'
                  : 'bg-slate-400'
              }`}
            />
            {cameraStatus}
          </div>

          <span className="text-xs font-semibold text-slate-200 truncate max-w-[150px] sm:max-w-xs">
            {useSampleFallback
              ? `${camera?.name || 'Camera'} (Simulated Feed)`
              : camera?.name || 'Primary CCTV Camera'}
          </span>

          {/* Flip Camera Button */}
          {(camera?.type === 'webcam' || camera?.type === 'usb') && !useSampleFallback && (
            <button
              id="btn-flip-camera"
              onClick={handleFlipCamera}
              disabled={videoDevices.length <= 1}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-medium text-slate-200 rounded-lg border border-slate-700 flex items-center gap-1 transition-all"
              title={videoDevices.length <= 1 ? 'Only one camera available.' : 'Flip Camera (Front/Back / Switch Device)'}
            >
              <RotateCcw className="w-3 h-3 text-blue-400" />
              <span>{videoDevices.length <= 1 ? 'Only one camera available.' : 'Flip Camera'}</span>
            </button>
          )}

          {/* Device Selector Dropdown */}
          {videoDevices.length > 1 && (camera?.type === 'webcam' || camera?.type === 'usb') && !useSampleFallback && (
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-[11px] text-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
            >
              {videoDevices.map((d, idx) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Camera Device #${idx + 1}`}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => {
              setStreamError(null);
              setUseSampleFallback(!useSampleFallback);
            }}
            className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[10px] font-sans font-semibold text-blue-400 hover:text-blue-300 rounded border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
            title="Toggle between real camera input and sample test video feed"
          >
            {useSampleFallback ? <Camera className="w-3 h-3" /> : <Video className="w-3 h-3" />}
            {useSampleFallback ? 'Use Camera' : 'Test Feed'}
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
          <span>
            Line Position: <strong className="text-blue-400">{settings.countingLine.positionPercent}%</strong>
          </span>
          <button
            onClick={() => {
              if (containerRef.current?.requestFullscreen) {
                containerRef.current.requestFullscreen();
              }
            }}
            className="p-1 text-slate-400 hover:text-white transition-colors"
            title="Toggle Fullscreen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
