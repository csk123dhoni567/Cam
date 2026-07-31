import { CameraSource, CounterStats, CrossingEventLog, HourlyAnalytics, AuthResponse, AuthUser, LoginCredentials, RegisterCredentials } from '../types';

const TOKEN_KEY = 'cctv_counter_jwt_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function loginUser(credentials: LoginCredentials): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Invalid credentials' }));
    throw new Error(err.detail || 'Login failed');
  }
  const data: AuthResponse = await res.json();
  setAuthToken(data.access_token);
  return data;
}

export async function registerUser(credentials: RegisterCredentials): Promise<AuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Registration failed' }));
    throw new Error(err.detail || 'Registration failed');
  }
  const data: AuthResponse = await res.json();
  setAuthToken(data.access_token);
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token found');
  const res = await fetch('/api/auth/me', {
    headers: { ...authHeaders() },
  });
  if (!res.ok) throw new Error('Session expired or invalid');
  return res.json();
}

export async function fetchStats(): Promise<CounterStats> {

  const res = await fetch('/api/stats');
  if (!res.ok) throw new Error('Failed to fetch stats');
  const data = await res.json();
  return {
    inCount: data.inCount || 0,
    outCount: data.outCount || 0,
    occupancy: data.occupancy || 0,
    fps: 0,
    cameraStatus: 'Live',
    currentTime: new Date().toLocaleTimeString(),
    totalDetectionsCurrentFrame: 0,
  };
}

export async function updateStatsOnServer(inCount: number, outCount: number, occupancy: number) {
  try {
    await fetch('/api/stats/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inCount, outCount, occupancy }),
    });
  } catch (err) {
    console.error('Failed to sync stats to server:', err);
  }
}

export async function resetServerStats() {
  const res = await fetch('/api/stats/reset', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset stats');
  return res.json();
}

export async function logCrossingEvent(event: {
  personId: number;
  direction: 'IN' | 'OUT';
  confidence: number;
  cameraName: string;
  occupancyAfter: number;
}) {
  try {
    await fetch('/api/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    });
  } catch (err) {
    console.error('Failed to log crossing event:', err);
  }
}

export async function fetchLogs(limit = 50): Promise<CrossingEventLog[]> {
  const res = await fetch(`/api/logs?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch logs');
  return res.json();
}

export async function fetchCameras(): Promise<CameraSource[]> {
  const res = await fetch('/api/cameras');
  if (!res.ok) throw new Error('Failed to fetch cameras');
  return res.json();
}

export async function addCameraSource(cam: Partial<CameraSource>): Promise<CameraSource> {
  const res = await fetch('/api/cameras', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cam),
  });
  if (!res.ok) throw new Error('Failed to create camera');
  return res.json();
}

export async function updateCameraSource(id: string, cam: Partial<CameraSource>): Promise<CameraSource> {
  const res = await fetch(`/api/cameras/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cam),
  });
  if (!res.ok) throw new Error('Failed to update camera');
  return res.json();
}

export async function testRtspConnection(rtspUrl: string): Promise<{ success: boolean; message: string; resolution?: string }> {
  const res = await fetch('/api/cameras/test-rtsp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: rtspUrl }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'RTSP connection failed' }));
    throw new Error(err.detail || 'RTSP connection failed');
  }
  return res.json();
}

export async function deleteCameraSource(id: string) {
  const res = await fetch(`/api/cameras/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete camera');
  return res.json();
}

export async function uploadVideoFile(file: File, cameraName?: string): Promise<CameraSource> {
  const formData = new FormData();
  formData.append('video', file);
  if (cameraName) formData.append('cameraName', cameraName);

  const res = await fetch('/api/upload-video', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) throw new Error('Failed to upload video');
  const data = await res.json();
  return data.camera;
}

export async function fetchHourlyAnalytics(): Promise<HourlyAnalytics[]> {
  const res = await fetch('/api/analytics/hourly');
  if (!res.ok) throw new Error('Failed to fetch hourly analytics');
  return res.json();
}

export function downloadCsvReportUrl(): string {
  return '/api/export-csv';
}

export async function downloadCsvReport(): Promise<void> {
  const response = await fetch('/api/export-csv');
  if (!response.ok) throw new Error('Failed to export CSV report');
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `people_counter_report_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export async function fetchUsers(): Promise<AuthUser[]> {
  const res = await fetch('/api/users', { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch user list');
  return res.json();
}

export async function createAdminUser(user: { username: string; email: string; password: string; role: string }): Promise<AuthUser> {
  const res = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(user),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to create user' }));
    throw new Error(err.detail || 'Failed to create user');
  }
  return res.json();
}

export async function updateUserRoleAdmin(id: string, role: string): Promise<AuthUser> {
  const res = await fetch(`/api/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ role }),
  });
  if (!res.ok) throw new Error('Failed to update user role');
  return res.json();
}

export async function deleteUserAdmin(id: string): Promise<void> {
  const res = await fetch(`/api/users/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete user');
}
