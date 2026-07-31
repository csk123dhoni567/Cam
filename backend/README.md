# AI CCTV & Video People Counter - FastAPI Backend

Production-ready FastAPI backend for AI People Counter powered by **OpenCV**, **Ultralytics YOLOv8**, **ByteTrack / Centroid Tracking**, and **SQLAlchemy SQLite/PostgreSQL**.

---

## 🌟 Key Capabilities

- **Ultralytics YOLOv8 Inference**: Detects people in real-time (`class 0 = person`) with GPU/CPU support.
- **OpenCV HOG Fallback**: Automatically switches to OpenCV HOG Descriptor if PyTorch/YOLO dependencies are not loaded.
- **Directional Line Crossing**: Real-time tracking of movement vectors across virtual horizontal or vertical counting lines (IN vs OUT detection).
- **Hysteresis & De-duplication**: Prevents double counting using trajectory memory and configurable pixel hysteresis boundaries.
- **RESTful Endpoints & MJPEG Stream**: Full compatibility with the web dashboard, supporting stats updates, crossing logs, camera CRUD, video file upload, hourly analytics, and `/video_feed` live stream.

---

## 📁 Folder Structure

```
backend/
├── main.py            # FastAPI main application with routes & MJPEG streamer
├── database.py        # SQLAlchemy database models & connection setup
├── models.py          # Pydantic validation schemas
├── detector.py        # YOLOv8 & OpenCV HOG person detection pipeline
├── tracker.py         # Centroid tracker & line crossing algorithms
├── requirements.txt   # Python package dependencies
├── Dockerfile         # Production Docker container definition
└── uploads/           # Storage directory for uploaded CCTV MP4 videos
```

---

## 🚀 Quick Start (Local)

### 1. Create Virtual Environment
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run FastAPI Server
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The interactive OpenAPI documentation will be accessible at:
- **Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

## 🐳 Running with Docker

```bash
docker build -t ai-people-counter-backend .
docker run -p 8000:8000 ai-people-counter-backend
```

---

## 📡 API Reference Endpoint Summary

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | API Health & status check |
| `GET` | `/api/stats` | Fetch current `inCount`, `outCount`, `occupancy` |
| `POST` | `/api/stats/update` | Update counter statistics |
| `POST` | `/api/stats/reset` | Reset counter totals and purge crossing logs |
| `GET` | `/api/logs` | Query recent directional crossing event history |
| `POST` | `/api/logs` | Create a new crossing event record |
| `GET` | `/api/cameras` | List configured cameras (Webcam, RTSP, Samples, Uploads) |
| `POST` | `/api/cameras` | Register a new camera source |
| `DELETE` | `/api/cameras/{id}` | Remove a camera source |
| `POST` | `/api/upload-video` | Upload MP4 CCTV video file for analysis |
| `GET` | `/api/analytics/hourly` | Retrieve aggregated hourly crossing trends |
| `GET` | `/video_feed` | Live MJPEG video stream with bounding boxes & HUD overlay |

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./counter_app_data.db` | Database connection string (SQLite or PostgreSQL) |
| `PORT` | `8000` | Port for Uvicorn server |
