import os
import time
import threading
import cv2
import numpy as np
from typing import Optional, Union, Tuple, Dict, Any


class CameraStream:
    """
    Thread-safe OpenCV Video Capture & Stream Manager.
    Supports:
    - Integrated Webcams / USB Cameras (device index 0, 1, 2...)
    - RTSP / HTTP IP Camera Streams (rtsp://...)
    - Uploaded MP4 / AVI / MKV Video Files
    - Auto-reconnect with exponential backoff on stream drop
    - Automatic video looping for local video file streams
    - Thread-safe frame retrieval with FPS rate control
    """

    def __init__(
        self,
        source: Union[int, str],
        name: str = "Primary CCTV Camera",
        camera_type: str = "webcam",  # 'webcam', 'usb', 'rtsp', 'video_upload', 'sample'
        target_fps: int = 30,
        auto_reconnect: bool = True,
        max_reconnect_attempts: int = 20,
        reconnect_interval: float = 2.0,
    ):
        self.source = source
        self.name = name
        self.camera_type = str(camera_type).lower()
        self.target_fps = target_fps
        self.auto_reconnect = auto_reconnect
        self.max_reconnect_attempts = max_reconnect_attempts
        self.reconnect_interval = reconnect_interval

        self.cap: Optional[cv2.VideoCapture] = None
        self.is_running: bool = False
        self.is_connected: bool = False
        self.status: str = "initialized"  # 'initialized', 'connecting', 'connected', 'reconnecting', 'error', 'stopped'
        self.error_message: Optional[str] = None

        self.latest_frame: Optional[np.ndarray] = None
        self.frame_count: int = 0
        self.fps_actual: float = 0.0

        self.lock = threading.Lock()
        self.thread: Optional[threading.Thread] = None

    def start(self):
        """Starts background thread to continuously capture frames from the camera or video source."""
        if self.is_running:
            return
        self.is_running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()

    def _open_capture(self) -> bool:
        """Attempts to open the video capture source."""
        if self.cap is not None:
            self.cap.release()

        self.status = "connecting"

        try:
            # 1. Webcam or USB Camera device index
            if self.camera_type in ("webcam", "usb") or str(self.source).isdigit():
                dev_index = int(self.source)
                self.cap = cv2.VideoCapture(dev_index)
                if not self.cap.isOpened():
                    # Fallback to V4L2 on Linux systems
                    self.cap = cv2.VideoCapture(dev_index, cv2.CAP_V4L2)

            # 2. RTSP IP Camera Stream
            elif self.camera_type == "rtsp" or str(self.source).startswith(("rtsp://", "http://", "https://")):
                # Set FFMPEG environment flags for stable TCP transport
                os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"
                self.cap = cv2.VideoCapture(str(self.source), cv2.CAP_FFMPEG)

            # 3. Uploaded MP4 / CCTV Video File
            elif self.camera_type in ("video_upload", "sample", "file"):
                filepath = str(self.source)
                if not os.path.exists(filepath):
                    self.status = "error"
                    self.error_message = f"Video file not found at path: {filepath}"
                    return False
                self.cap = cv2.VideoCapture(filepath)

            # 4. Fallback generic capture
            else:
                self.cap = cv2.VideoCapture(self.source)

            if self.cap and self.cap.isOpened():
                self.is_connected = True
                self.status = "connected"
                self.error_message = None
                print(f"[CameraStream] Successfully connected to '{self.name}' ({self.source})")
                return True
            else:
                self.is_connected = False
                self.status = "error"
                self.error_message = f"Could not open video capture source: {self.source}"
                return False

        except Exception as e:
            self.is_connected = False
            self.status = "error"
            self.error_message = str(e)
            print(f"[CameraStream] Error opening camera stream '{self.name}': {e}")
            return False

    def _capture_loop(self):
        """Continuous background thread handling frame reads and automatic reconnection."""
        attempt = 0

        while self.is_running:
            if not self.is_connected or self.cap is None or not self.cap.isOpened():
                if self.auto_reconnect and attempt < self.max_reconnect_attempts:
                    attempt += 1
                    self.status = "reconnecting"
                    # Exponential backoff capped at 10 seconds
                    backoff = min(self.reconnect_interval * (1.5 ** (attempt - 1)), 10.0)
                    print(
                        f"[CameraStream] Connection lost for '{self.name}'. "
                        f"Reconnecting (Attempt {attempt}/{self.max_reconnect_attempts}) in {backoff:.1f}s..."
                    )
                    time.sleep(backoff)

                    if self._open_capture():
                        attempt = 0
                    continue
                else:
                    self.status = "disconnected"
                    time.sleep(1.0)
                    continue

            # Read frame from stream
            start_time = time.time()
            ret, frame = self.cap.read()

            if ret and frame is not None:
                attempt = 0  # Reset retry counter on successful frame read
                with self.lock:
                    self.latest_frame = frame
                    self.frame_count += 1

                # Smooth calculation of actual FPS
                elapsed = time.time() - start_time
                if elapsed > 0:
                    self.fps_actual = 0.9 * self.fps_actual + 0.1 * (1.0 / elapsed)

                # Frame throttling rate control
                target_delay = (1.0 / max(1, self.target_fps)) - elapsed
                if target_delay > 0:
                    time.sleep(target_delay)

            else:
                # Video file reached EOF -> Loop back to frame 0
                if self.camera_type in ("video_upload", "sample", "file"):
                    print(f"[CameraStream] Video stream '{self.name}' reached end of file, looping back.")
                    self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    time.sleep(0.05)
                else:
                    # RTSP / Webcam signal dropped frame
                    print(f"[CameraStream] Frame read warning for '{self.name}'. Triggering reconnect...")
                    self.is_connected = False
                    self.status = "reconnecting"

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        """Thread-safe retrieval of the latest video frame."""
        with self.lock:
            if self.latest_frame is not None:
                return True, self.latest_frame.copy()
            return False, None

    def get_info(self) -> Dict[str, Any]:
        """Returns runtime status and diagnostic metadata for the camera stream."""
        width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH)) if self.cap else 0
        height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) if self.cap else 0

        return {
            "name": self.name,
            "source": str(self.source),
            "camera_type": self.camera_type,
            "status": self.status,
            "is_connected": self.is_connected,
            "fps_actual": round(self.fps_actual, 1),
            "resolution": f"{width}x{height}",
            "frameCount": self.frame_count,
            "error": self.error_message,
        }

    def stop(self):
        """Stops stream thread and releases hardware resources."""
        self.is_running = False
        self.is_connected = False
        self.status = "stopped"
        if self.thread is not None and self.thread.is_alive():
            self.thread.join(timeout=2.0)
        if self.cap is not None:
            self.cap.release()
            self.cap = None
        print(f"[CameraStream] Stopped stream '{self.name}'")


class CameraManager:
    """
    Central Manager for multiple simultaneous camera streams.
    Supports dynamic registration, frame reading, and lifecycle management
    for Webcams, USB devices, RTSP streams, and Video uploads.
    """

    def __init__(self):
        self.streams: Dict[str, CameraStream] = {}

    def add_camera(
        self,
        cam_id: str,
        source: Union[int, str],
        name: str = "CCTV Camera",
        camera_type: str = "webcam",
    ) -> CameraStream:
        """Register and launch a new camera stream."""
        if cam_id in self.streams:
            self.stop_camera(cam_id)

        stream = CameraStream(source=source, name=name, camera_type=camera_type)
        self.streams[cam_id] = stream
        stream.start()
        return stream

    def get_frame(self, cam_id: str) -> Tuple[bool, Optional[np.ndarray]]:
        """Retrieve the latest frame for a registered camera stream."""
        if cam_id in self.streams:
            return self.streams[cam_id].read_frame()
        return False, None

    def get_all_status(self) -> Dict[str, Dict[str, Any]]:
        """Get runtime diagnostics for all active camera streams."""
        return {cam_id: stream.get_info() for cam_id, stream in self.streams.items()}

    def stop_camera(self, cam_id: str):
        """Stop and remove a camera stream."""
        if cam_id in self.streams:
            self.streams[cam_id].stop()
            del self.streams[cam_id]

    def stop_all(self):
        """Gracefully stop all camera streams."""
        for cam_id in list(self.streams.keys()):
            self.stop_camera(cam_id)
