import path from 'path';
import fs from 'fs';

const dbFilePath = path.resolve(process.cwd(), 'counter_app_data.json');

interface UserData {
  id: string;
  username: string;
  email: string;
  hashedPassword: string;
  role: string;
  createdAt: string;
}

interface DBData {
  users: UserData[];
  cameras: Array<{
    id: string;
    name: string;
    type: string;
    url?: string;
    deviceId?: string;
    username?: string;
    password?: string;
    location?: string;
    status: string;
    createdAt: string;
  }>;
  crossing_logs: Array<{
    id: string;
    timestamp: string;
    personId: number;
    direction: 'IN' | 'OUT';
    confidence: number;
    cameraName: string;
    occupancyAfter: number;
  }>;
  counter_summary: {
    id: number;
    inCount: number;
    outCount: number;
    occupancy: number;
    updatedAt: string;
  };
  settings: Record<string, string>;
}

const defaultData: DBData = {
  users: [
    {
      id: 'usr-admin-01',
      username: 'admin',
      email: 'admin@example.com',
      // Store PBKDF2 hash or hashed password for Admin@123
      hashedPassword: 'salt123$Admin@123',
      role: 'administrator',
      createdAt: new Date().toISOString(),
    },
  ],
  cameras: [
    {
      id: 'cam-1',
      name: 'Entrance Doorway - CCTV 01',
      type: 'sample',
      url: 'sample_doorway_1',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cam-2',
      name: 'Main Lobby West - CCTV 02',
      type: 'sample',
      url: 'sample_lobby_2',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cam-3',
      name: 'Webcam Primary',
      type: 'webcam',
      url: '',
      status: 'inactive',
      createdAt: new Date().toISOString(),
    },
  ],
  crossing_logs: [],
  counter_summary: {
    id: 1,
    inCount: 0,
    outCount: 0,
    occupancy: 0,
    updatedAt: new Date().toISOString(),
  },
  settings: {},
};

let store: DBData = defaultData;

function loadStore() {
  try {
    if (fs.existsSync(dbFilePath)) {
      const content = fs.readFileSync(dbFilePath, 'utf-8');
      const parsed = JSON.parse(content);
      store = { ...defaultData, ...parsed };

      // Ensure users array exists
      if (!Array.isArray(store.users) || store.users.length === 0) {
        store.users = [...defaultData.users];
        saveStore();
      } else {
        // Ensure default admin user exists
        const hasAdmin = store.users.some(
          (u) =>
            u.email.toLowerCase() === 'admin@example.com' ||
            u.username.toLowerCase() === 'admin'
        );
        if (!hasAdmin) {
          store.users.unshift(...defaultData.users);
          saveStore();
        }
      }
    } else {
      saveStore();
    }
  } catch (e) {
    console.error('Error loading DB store, resetting to default:', e);
    store = defaultData;
    saveStore();
  }
}

function saveStore() {
  try {
    fs.writeFileSync(dbFilePath, JSON.stringify(store, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving DB store:', e);
  }
}

export async function initDatabase() {
  loadStore();
  console.log('JSON File DB Initialized at', dbFilePath);
}

export async function dbRun(sql: string, params: any[] = []): Promise<{ lastID: number; changes: number }> {
  loadStore();
  const normalizedSql = sql.trim().toUpperCase();

  if (normalizedSql.startsWith('UPDATE COUNTER_SUMMARY')) {
    if (sql.includes('inCount = 0')) {
      store.counter_summary.inCount = 0;
      store.counter_summary.outCount = 0;
      store.counter_summary.occupancy = 0;
      store.counter_summary.updatedAt = new Date().toISOString();
    } else {
      store.counter_summary.inCount = params[0] ?? store.counter_summary.inCount;
      store.counter_summary.outCount = params[1] ?? store.counter_summary.outCount;
      store.counter_summary.occupancy = params[2] ?? store.counter_summary.occupancy;
      store.counter_summary.updatedAt = new Date().toISOString();
    }
    saveStore();
    return { lastID: 1, changes: 1 };
  }

  if (normalizedSql.startsWith('DELETE FROM CROSSING_LOGS')) {
    const changes = store.crossing_logs.length;
    store.crossing_logs = [];
    saveStore();
    return { lastID: 0, changes };
  }

  if (normalizedSql.startsWith('INSERT INTO CROSSING_LOGS')) {
    const [id, personId, direction, confidence, cameraName, occupancyAfter] = params;
    store.crossing_logs.unshift({
      id: id || `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      personId: Number(personId),
      direction,
      confidence: Number(confidence),
      cameraName,
      occupancyAfter: Number(occupancyAfter),
    });
    saveStore();
    return { lastID: 1, changes: 1 };
  }

  if (normalizedSql.startsWith('INSERT INTO CAMERAS')) {
    const [id, name, type, url, deviceId, status, username, password, location] = params;
    store.cameras.unshift({
      id,
      name,
      type,
      url: url || '',
      deviceId: deviceId || '',
      username: username || '',
      password: password || '',
      location: location || '',
      status: status || 'active',
      createdAt: new Date().toISOString(),
    });
    saveStore();
    return { lastID: 1, changes: 1 };
  }

  if (normalizedSql.startsWith('UPDATE CAMERAS')) {
    const camId = params[params.length - 1];
    const camIndex = store.cameras.findIndex((c) => c.id === camId);
    if (camIndex !== -1) {
      if (params.length >= 4) {
        store.cameras[camIndex] = {
          ...store.cameras[camIndex],
          name: params[0] || store.cameras[camIndex].name,
          type: params[1] || store.cameras[camIndex].type,
          url: params[2] !== undefined ? params[2] : store.cameras[camIndex].url,
          location: params[3] !== undefined ? params[3] : store.cameras[camIndex].location,
        };
      }
      saveStore();
      return { lastID: 1, changes: 1 };
    }
    return { lastID: 0, changes: 0 };
  }

  if (normalizedSql.startsWith('DELETE FROM CAMERAS')) {
    const camId = params[0];
    const initialLen = store.cameras.length;
    store.cameras = store.cameras.filter((c) => c.id !== camId);
    saveStore();
    return { lastID: 0, changes: initialLen - store.cameras.length };
  }

  return { lastID: 0, changes: 0 };
}

export async function updateCameraInDb(id: string, updates: Partial<(typeof store.cameras)[0]>) {
  loadStore();
  const index = store.cameras.findIndex((c) => c.id === id);
  if (index !== -1) {
    store.cameras[index] = { ...store.cameras[index], ...updates };
    saveStore();
    return store.cameras[index];
  }
  throw new Error('Camera not found');
}

export async function getAllUsers(): Promise<Omit<UserData, 'hashedPassword'>[]> {
  loadStore();
  return store.users.map(({ hashedPassword, ...user }) => user);
}

export async function updateUserRole(id: string, role: string) {
  loadStore();
  const user = store.users.find((u) => u.id === id);
  if (user) {
    user.role = role;
    saveStore();
    return user;
  }
  throw new Error('User not found');
}

export async function deleteUser(id: string) {
  loadStore();
  const initialLen = store.users.length;
  store.users = store.users.filter((u) => u.id !== id);
  saveStore();
  return store.users.length < initialLen;
}

export async function dbGet<T = any>(sql: string, params: any[] = []): Promise<T | undefined> {
  loadStore();
  const normalizedSql = sql.trim().toUpperCase();

  if (normalizedSql.includes('COUNTER_SUMMARY')) {
    return store.counter_summary as unknown as T;
  }

  if (normalizedSql.includes('CAMERAS WHERE ID =')) {
    const camId = params[0];
    return store.cameras.find((c) => c.id === camId) as unknown as T;
  }

  return undefined;
}

export async function findUserByUsernameOrEmail(identifier: string): Promise<UserData | undefined> {
  loadStore();
  const clean = identifier.trim().toLowerCase();
  return store.users.find(
    (u) => u.username.toLowerCase() === clean || u.email.toLowerCase() === clean
  );
}

export async function findUserById(id: string): Promise<UserData | undefined> {
  loadStore();
  return store.users.find((u) => u.id === id);
}

export async function createUser(user: UserData): Promise<UserData> {
  loadStore();
  store.users.unshift(user);
  saveStore();
  return user;
}

export async function dbAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  loadStore();
  const normalizedSql = sql.trim().toUpperCase();

  if (normalizedSql.includes('CROSSING_LOGS')) {
    if (normalizedSql.includes('GROUP BY') || normalizedSql.includes('STRFTIME')) {
      const hourlyMap: Record<string, { hour: string; inCount: number; outCount: number; peakOccupancy: number }> = {};
      
      for (const log of store.crossing_logs) {
        const hour = new Date(log.timestamp).getHours().toString().padStart(2, '0') + ':00';
        if (!hourlyMap[hour]) {
          hourlyMap[hour] = { hour, inCount: 0, outCount: 0, peakOccupancy: 0 };
        }
        if (log.direction === 'IN') hourlyMap[hour].inCount++;
        if (log.direction === 'OUT') hourlyMap[hour].outCount++;
        hourlyMap[hour].peakOccupancy = Math.max(hourlyMap[hour].peakOccupancy, log.occupancyAfter);
      }

      return Object.values(hourlyMap).sort((a, b) => a.hour.localeCompare(b.hour)) as unknown as T[];
    }

    const limit = params[0] ? Number(params[0]) : 50;
    return store.crossing_logs.slice(0, limit) as unknown as T[];
  }

  if (normalizedSql.includes('CAMERAS')) {
    return store.cameras as unknown as T[];
  }

  return [];
}
