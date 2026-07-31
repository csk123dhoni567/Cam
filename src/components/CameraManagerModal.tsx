import React, { useState, useEffect } from 'react';
import {
  X,
  Camera,
  Upload,
  Link2,
  Video,
  CheckCircle,
  AlertCircle,
  Trash2,
  Plus,
  Edit2,
  Save,
  Activity,
  RefreshCw,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import { CameraSource, SourceType } from '../types';
import {
  uploadVideoFile,
  addCameraSource,
  updateCameraSource,
  deleteCameraSource,
  testRtspConnection,
} from '../services/api';

interface CameraManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  cameras: CameraSource[];
  activeCamera: CameraSource | null;
  onSelectCamera: (cam: CameraSource) => void;
  onRefreshCameras: () => void;
}

export const CameraManagerModal: React.FC<CameraManagerModalProps> = ({
  isOpen,
  onClose,
  cameras,
  activeCamera,
  onSelectCamera,
  onRefreshCameras,
}) => {
  const [activeTab, setActiveTab] = useState<SourceType>('webcam');
  const [usbDevices, setUsbDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedUsbId, setSelectedUsbId] = useState('');
  const [rtspUrl, setRtspUrl] = useState('');
  const [cameraName, setCameraName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Editing state
  const [editingCamera, setEditingCamera] = useState<CameraSource | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editType, setEditType] = useState<SourceType>('rtsp');

  // RTSP Testing state
  const [isTestingRtsp, setIsTestingRtsp] = useState(false);
  const [rtspTestResult, setRtspTestResult] = useState<{
    success: boolean;
    message: string;
    resolution?: string;
  } | null>(null);

  // Status message
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Scan USB camera devices on open
  useEffect(() => {
    if (isOpen) {
      scanUsbDevices();
    }
  }, [isOpen]);

  const scanUsbDevices = () => {
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setUsbDevices(videoInputs);
        if (videoInputs.length > 0 && !selectedUsbId) {
          setSelectedUsbId(videoInputs[0].deviceId);
        }
      });
    }
  };

  if (!isOpen) return null;

  // 1. ADD WEBCAM
  const handleAddWebcam = async () => {
    try {
      setIsSaving(true);
      const name = cameraName.trim() || 'Built-in Webcam Feed';
      const newCam = await addCameraSource({
        name,
        type: 'webcam',
        status: 'active',
      });
      onRefreshCameras();
      onSelectCamera(newCam);
      setCameraName('');
      setStatusMessage({ type: 'success', text: 'Built-in Webcam source saved & activated!' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Failed to add webcam: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // 2. ADD USB CAMERA
  const handleAddUsbCamera = async () => {
    try {
      setIsSaving(true);
      const device = usbDevices.find((d) => d.deviceId === selectedUsbId);
      const name = cameraName.trim() || device?.label || `USB Cam ${usbDevices.indexOf(device!) + 1}`;
      const newCam = await addCameraSource({
        name,
        type: 'usb',
        deviceId: selectedUsbId,
        status: 'active',
      });
      onRefreshCameras();
      onSelectCamera(newCam);
      setCameraName('');
      setStatusMessage({ type: 'success', text: 'USB Camera added and saved successfully!' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Failed to save USB camera: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // 3. TEST RTSP CONNECTION
  const handleTestRtspConnection = async (urlToTest: string) => {
    if (!urlToTest.trim()) {
      setRtspTestResult({
        success: false,
        message: 'Please enter a valid RTSP stream URL first (e.g. rtsp://192.168.1.100:554/stream1).',
      });
      return;
    }

    try {
      setIsTestingRtsp(true);
      setRtspTestResult(null);
      const result = await testRtspConnection(urlToTest.trim());
      setRtspTestResult(result);
    } catch (err: any) {
      setRtspTestResult({
        success: false,
        message: err.message || 'Unable to connect to RTSP server. Verify IP, credentials, and network firewall.',
      });
    } finally {
      setIsTestingRtsp(false);
    }
  };

  // 4. ADD / SAVE RTSP CAMERA
  const handleAddRtspCamera = async () => {
    if (!rtspUrl.trim()) return;
    try {
      setIsSaving(true);
      const name = cameraName.trim() || 'RTSP Security Camera';
      const newCam = await addCameraSource({
        name,
        type: 'rtsp',
        url: rtspUrl.trim(),
        status: 'active',
      });
      onRefreshCameras();
      onSelectCamera(newCam);
      setRtspUrl('');
      setCameraName('');
      setRtspTestResult(null);
      setStatusMessage({ type: 'success', text: 'RTSP CCTV stream saved & activated!' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Failed to save RTSP camera: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // 5. UPLOAD MP4 VIDEO
  const handleUploadMp4 = async () => {
    if (!selectedFile) return;
    try {
      setIsUploading(true);
      setStatusMessage({ type: 'info', text: 'Uploading CCTV video recording file...' });
      const name = cameraName.trim() || selectedFile.name;
      const newCam = await uploadVideoFile(selectedFile, name);
      onRefreshCameras();
      onSelectCamera(newCam);
      setIsUploading(false);
      setSelectedFile(null);
      setCameraName('');
      setStatusMessage({ type: 'success', text: 'MP4 CCTV video uploaded and saved successfully!' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setIsUploading(false);
      setStatusMessage({ type: 'error', text: `Upload failed: ${err.message}` });
    }
  };

  // 6. EDIT CAMERA
  const handleStartEditing = (cam: CameraSource) => {
    setEditingCamera(cam);
    setEditName(cam.name);
    setEditUrl(cam.url || '');
    setEditType(cam.type);
    setRtspTestResult(null);
  };

  // 7. SAVE EDITED CAMERA
  const handleSaveEditedCamera = async () => {
    if (!editingCamera) return;
    try {
      setIsSaving(true);
      const updated = await updateCameraSource(editingCamera.id, {
        name: editName.trim() || editingCamera.name,
        url: editUrl.trim(),
        type: editType,
      });
      onRefreshCameras();
      if (activeCamera?.id === editingCamera.id) {
        onSelectCamera(updated);
      }
      setEditingCamera(null);
      setStatusMessage({ type: 'success', text: 'Camera details updated and saved successfully!' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Failed to update camera: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // 8. DELETE CAMERA
  const handleDeleteCamera = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this camera source?')) return;
    try {
      await deleteCameraSource(id);
      onRefreshCameras();
      setStatusMessage({ type: 'info', text: 'Camera removed successfully.' });
      setTimeout(() => setStatusMessage(null), 2500);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Failed to delete camera: ${err.message}` });
    }
  };

  return (
    <div id="modal-camera-manager" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl text-slate-100 overflow-hidden my-auto">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Camera Management & Sources
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono">
                  {cameras.length} Active
                </span>
              </h2>
              <p className="text-xs text-slate-400">Add, Edit, Delete, or Test RTSP, USB, Webcam & MP4 Video Streams</p>
            </div>
          </div>
          <button
            id="btn-close-camera-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Source Type Selector Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-2 gap-1 overflow-x-auto">
          {[
            { id: 'webcam', label: 'Built-in Webcam', icon: Camera },
            { id: 'usb', label: 'USB Camera', icon: Video },
            { id: 'rtsp', label: 'RTSP CCTV Feed', icon: Link2 },
            { id: 'video_upload', label: 'Upload MP4 Video', icon: Upload },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as SourceType);
                  setEditingCamera(null);
                  setRtspTestResult(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === tab.id && !editingCamera
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Global Notification Banner */}
        {statusMessage && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl text-xs font-medium flex items-center justify-between border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                : statusMessage.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                : 'bg-blue-500/10 border-blue-500/20 text-blue-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button onClick={() => setStatusMessage(null)} className="opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 space-y-6">

          {/* EDIT CAMERA MODE */}
          {editingCamera ? (
            <div className="bg-slate-950/80 border border-blue-500/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-blue-400 font-bold text-xs uppercase tracking-wider">
                  <Edit2 className="w-4 h-4" /> Editing Camera Source: {editingCamera.id}
                </div>
                <button
                  onClick={() => setEditingCamera(null)}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Cancel Edit
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">Camera Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">Source Type</label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as SourceType)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    <option value="webcam">Built-in Webcam</option>
                    <option value="usb">USB Camera</option>
                    <option value="rtsp">RTSP CCTV Feed</option>
                    <option value="video_upload">Uploaded MP4</option>
                  </select>
                </div>
              </div>

              {(editType === 'rtsp' || editType === 'video_upload') && (
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Stream URL / Video Path
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      placeholder="rtsp://admin:password@192.168.1.100:554/stream1"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
                    />
                    {editType === 'rtsp' && (
                      <button
                        type="button"
                        onClick={() => handleTestRtspConnection(editUrl)}
                        disabled={isTestingRtsp}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 rounded-xl whitespace-nowrap flex items-center gap-1.5 transition-colors"
                      >
                        {isTestingRtsp ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                        )}
                        <span>Test RTSP</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* RTSP Test Results Box */}
              {rtspTestResult && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    rtspTestResult.success
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {rtspTestResult.success ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{rtspTestResult.message}</div>
                    {rtspTestResult.resolution && (
                      <div className="text-[10px] opacity-80 mt-0.5">Stream Resolution: {rtspTestResult.resolution}</div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCamera(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditedCamera}
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
                >
                  <Save className="w-4 h-4" /> Save Camera Changes
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* TAB 1: WEBCAM */}
              {activeTab === 'webcam' && (
                <div className="space-y-4">
                  <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-200">Built-in Device Camera</div>
                      <div className="text-[11px] text-slate-400">Uses browser media devices API for live video input</div>
                    </div>
                    <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2.5 py-1 rounded-lg font-mono">
                      DIRECT
                    </span>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">Camera Label / Location</label>
                    <input
                      type="text"
                      placeholder="e.g. Main Lobby Built-in Camera"
                      value={cameraName}
                      onChange={(e) => setCameraName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    onClick={handleAddWebcam}
                    disabled={isSaving}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20"
                  >
                    <Save className="w-4 h-4" /> Save & Activate Webcam
                  </button>
                </div>
              )}

              {/* TAB 2: USB CAMERA */}
              {activeTab === 'usb' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-medium text-slate-300">Select USB Hardware Device</label>
                      <button
                        onClick={scanUsbDevices}
                        className="text-[11px] text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Rescan Devices
                      </button>
                    </div>
                    <select
                      value={selectedUsbId}
                      onChange={(e) => setSelectedUsbId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      {usbDevices.length === 0 ? (
                        <option value="">No external USB cameras detected. Plug in camera & rescan.</option>
                      ) : (
                        usbDevices.map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `External USB Video Input ${i + 1}`}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">Custom Camera Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Turnstile Gate USB Cam"
                      value={cameraName}
                      onChange={(e) => setCameraName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    onClick={handleAddUsbCamera}
                    disabled={!selectedUsbId || isSaving}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20"
                  >
                    <Plus className="w-4 h-4" /> Save USB Camera Source
                  </button>
                </div>
              )}

              {/* TAB 3: RTSP CCTV FEED */}
              {activeTab === 'rtsp' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      RTSP Stream / CCTV Feed URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="rtsp://admin:password@192.168.1.100:554/stream1"
                        value={rtspUrl}
                        onChange={(e) => {
                          setRtspUrl(e.target.value);
                          setRtspTestResult(null);
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleTestRtspConnection(rtspUrl)}
                        disabled={isTestingRtsp || !rtspUrl.trim()}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold text-blue-400 rounded-xl whitespace-nowrap flex items-center gap-1.5 transition-colors"
                      >
                        {isTestingRtsp ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                        )}
                        <span>{isTestingRtsp ? 'Testing...' : 'Test Connection'}</span>
                      </button>
                    </div>
                  </div>

                  {/* RTSP Test Results Box */}
                  {rtspTestResult && (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                        rtspTestResult.success
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {rtspTestResult.success ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-bold">{rtspTestResult.message}</div>
                        {rtspTestResult.resolution && (
                          <div className="text-[10px] opacity-80 mt-0.5">Verified Resolution: {rtspTestResult.resolution}</div>
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">Camera Location Name</label>
                    <input
                      type="text"
                      placeholder="e.g. North Gate Entrance CCTV"
                      value={cameraName}
                      onChange={(e) => setCameraName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    onClick={handleAddRtspCamera}
                    disabled={!rtspUrl.trim() || isSaving}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20"
                  >
                    <Save className="w-4 h-4" /> Save RTSP Camera
                  </button>
                </div>
              )}

              {/* TAB 4: UPLOAD MP4 VIDEO */}
              {activeTab === 'video_upload' && (
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-slate-800 hover:border-blue-500/50 rounded-2xl p-6 text-center bg-slate-950/50 transition-colors">
                    <Upload className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-200 mb-1">
                      Upload CCTV Recording File (MP4, WEBM, AVI)
                    </p>
                    <p className="text-[11px] text-slate-500 mb-3">Up to 100MB video file</p>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/avi,video/mkv"
                      id="mp4-file-input"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setSelectedFile(e.target.files[0]);
                        }
                      }}
                      className="hidden"
                    />
                    <label
                      htmlFor="mp4-file-input"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl cursor-pointer border border-slate-700 transition-colors"
                    >
                      Choose Video File
                    </label>
                    {selectedFile && (
                      <div className="mt-3 text-xs font-mono text-emerald-400 font-medium">
                        Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(1)} MB)
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">Video Feed Label</label>
                    <input
                      type="text"
                      placeholder="e.g. Foot traffic sample recording #01"
                      value={cameraName}
                      onChange={(e) => setCameraName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    onClick={handleUploadMp4}
                    disabled={!selectedFile || isUploading}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20"
                  >
                    <Upload className="w-4 h-4" /> {isUploading ? 'Uploading Video File...' : 'Save & Process Video File'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* MANAGED CAMERAS LIST TABLE */}
          <div className="pt-5 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-blue-400" />
                Configured Camera Sources List ({cameras.length})
              </h3>
              <button
                onClick={onRefreshCameras}
                className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" /> Refresh List
              </button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {cameras.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800">
                  No cameras registered yet. Use the tabs above to add your first camera stream.
                </div>
              ) : (
                cameras.map((cam) => {
                  const isActive = activeCamera?.id === cam.id;
                  return (
                    <div
                      key={cam.id}
                      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                        isActive
                          ? 'bg-blue-500/10 border-blue-500/50 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100 truncate flex items-center gap-2">
                            <span>{cam.name}</span>
                            <span className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono uppercase">
                              {cam.type}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono truncate max-w-xs">
                            {cam.url || cam.deviceId || 'Local Browser Device'}
                          </div>
                        </div>
                      </div>

                      {/* Actions: Select / Edit / Delete */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            onSelectCamera(cam);
                            onClose();
                          }}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition-colors ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>{isActive ? 'Active' : 'Select'}</span>
                        </button>

                        <button
                          onClick={() => handleStartEditing(cam)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors"
                          title="Edit Camera Details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={(e) => handleDeleteCamera(cam.id, e)}
                          className="p-1.5 bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 rounded-lg transition-colors"
                          title="Delete Camera Source"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
