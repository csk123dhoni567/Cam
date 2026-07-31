# AI CCTV & Video People Counter Command Station

An enterprise-grade, real-time AI computer vision and analytics platform for tracking foot traffic, counting ingress (IN) / egress (OUT) movements, monitoring live occupancy, managing multiple camera feeds (Webcam, USB, RTSP CCTV, uploaded MP4 recordings), and exporting downloadable CSV logs & SQLite database records.

---

## 🌟 Key Features

- **Live Vision Tracking & Direction Line**: Real-time person detection and centroid tracking with configurable horizontal or vertical counting threshold lines and custom hysteresis sensitivity.
- **Real-Time Analytics Dashboard**: Real-time counters for **IN Counter**, **OUT Counter**, **Live Occupancy**, and active **Camera Status**. Audio audio alerts on threshold crossing events.
- **Camera Stream Management**:
  - Built-in device Webcams
  - External USB hardware cameras
  - RTSP / HTTP IP CCTV streams (with connection testing tool)
  - Uploaded MP4 / AVI / MKV CCTV video recordings
- **SQLite Database Persistence**: Stores complete crossing event logs with Person ID, Direction (IN/OUT), Date, Time, Camera Name, Confidence Score, and Occupancy After Event.
- **CSV Report Generator**: Export instant CSV reports filtered by camera name or direction for auditing and analytics.
- **JWT Authentication & Protected Actions**: Secure authentication (Sign In & Sign Up) with PBKDF2 password hashing and signed JWT bearer tokens protecting sensitive configuration controls, camera management, and count resets.
- **Hourly Traffic Analytics**: Interactive charts showing traffic distribution and peak occupancy hours.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts, HTML5 Canvas.
- **Full-Stack Node Server**: Node.js, Express, Vite middleware, SQLite3 database, Multer video file handler.
- **Python Backend (Optional)**: FastAPI, Uvicorn, OpenCV, SQLAlchemy, Pydantic, Ultralytics YOLOv8.

---

## 🔐 Environment Variables

Reference standard environment variables in `.env.example`:

| Environment Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Server listening port | `3000` |
| `NODE_ENV` | Application environment mode | `production` |
| `JWT_SECRET_KEY` | Secret key used for signing JWT authentication tokens | `your_secure_secret_key` |
| `GEMINI_API_KEY` | Optional API key for Google Gemini AI features | `MY_GEMINI_API_KEY` |
| `APP_URL` | Base public deployment URL | `https://your-app.onrender.com` |

---

## 🚀 Local Development Setup

1. **Clone Repository & Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Development Server**:
   ```bash
   npm run dev
   ```
   The application will boot on `http://localhost:3000`.

3. **Default Admin Login Credentials**:
   - **Username**: `admin`
   - **Password**: `admin123`

---

## ☁️ Render Deployment Guide

### Option 1: Render Blueprint Deployment (Recommended)

1. Connect your repository to [Render](https://render.com).
2. Click **New** -> **Blueprint**.
3. Select this repository containing `render.yaml`.
4. Render will automatically detect and configure the web service:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Environment Variables**: Automatically configured via `render.yaml`.
5. Click **Apply** to deploy.

### Option 2: Manual Web Service Creation on Render

1. Log into your Render dashboard and click **New +** -> **Web Service**.
2. Connect your Git repository.
3. Configure the following settings:
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
4. In **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - `PORT` = `3000`
   - `JWT_SECRET_KEY` = `[Generate a secure secret string]`
5. Click **Create Web Service**.

---

## 📊 CSV Export & API Endpoints

- `GET /api/stats` - Fetch live occupancy and counter totals.
- `POST /api/stats/update` - Update counter totals on line crossing.
- `POST /api/stats/reset` - Reset counts and clear event history (Protected).
- `GET /api/logs` - Retrieve historical crossing log entries.
- `GET /api/export-csv` - Download CSV report (`people_counter_report_YYYYMMDD.csv`).
- `POST /api/auth/login` - Authenticate operator and receive JWT token.
- `POST /api/auth/register` - Register a new operator account.
- `GET /api/cameras` - List configured camera sources.
- `POST /api/cameras` - Register a new RTSP/USB/Webcam feed.
- `POST /api/cameras/test-rtsp` - Verify RTSP camera network connectivity.

---

## 📄 License

MIT License - Open for enterprise and commercial CCTV deployments.
