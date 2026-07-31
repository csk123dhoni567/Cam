export type SourceType = 'webcam' | 'usb' | 'rtsp' | 'video_upload' | 'sample';

export interface CameraSource {
  id: string;
  name: string;
  type: SourceType;
  url?: string; // RTSP or uploaded video path or sample URL
  deviceId?: string; // USB camera device id
  username?: string; // RTSP username
  password?: string; // RTSP password
  location?: string; // Physical camera location
  status: 'active' | 'inactive' | 'error' | 'connecting';
  resolution?: string;
  fps?: number;
  lastActive?: string;
}

export interface NotificationToast {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TrackedPerson {
  id: number;
  bbox: BoundingBox; // normalized or pixel coordinates
  center: { x: number; y: number };
  history: Array<{ x: number; y: number; timestamp: number }>;
  confidence: number;
  class: 'person';
  direction: 'IN' | 'OUT' | 'UNKNOWN';
  counted: boolean;
  firstSeen: number;
  lastSeen: number;
  color: string;
}

export interface CountingLineSettings {
  orientation: 'vertical' | 'horizontal';
  positionPercent: number; // 0 to 100 (% of width for vertical, % of height for horizontal)
  color: string; // e.g. '#3b82f6' for blue line
  lineWidth: number; // e.g. 4
  triggerSensitivity: number; // distance buffer around line
  invertDirection: boolean; // if true, swap IN and OUT
}

export interface DetectionSettings {
  minConfidence: number; // e.g. 0.4
  showBoundingBoxes: boolean;
  showPersonIDs: boolean;
  showTrails: boolean;
  showCountingLine: boolean;
  soundAlert: boolean;
  targetFPS: number;
  countingLine: CountingLineSettings;
}

export interface CounterStats {
  inCount: number;
  outCount: number;
  occupancy: number;
  fps: number;
  cameraStatus: 'Live' | 'Connected' | 'Disconnected' | 'Error' | 'Processing';
  currentTime: string;
  totalDetectionsCurrentFrame: number;
}

export interface CrossingEventLog {
  id: string;
  timestamp: string;
  personId: number;
  direction: 'IN' | 'OUT';
  confidence: number;
  cameraName: string;
  occupancyAfter: number;
}

export interface HourlyAnalytics {
  hour: string;
  inCount: number;
  outCount: number;
  peakOccupancy: number;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface RegisterCredentials {
  username: string;
  email: string;
  password: string;
}
