import time
import cv2
import numpy as np

# Try importing Ultralytics YOLO, fallback to OpenCV HOG if unavailable
YOLO_AVAILABLE = False
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError:
    YOLO_AVAILABLE = False


class PersonDetector:
    def __init__(self, model_name: str = "yolov8n.pt", conf_threshold: float = 0.45):
        self.conf_threshold = conf_threshold
        self.yolo_model = None
        self.hog_detector = None
        self.backend_type = "HOG"

        if YOLO_AVAILABLE:
            try:
                # Load lightweight YOLOv8 Nano model for fast CPU/GPU inference
                self.yolo_model = YOLO(model_name)
                self.backend_type = "YOLOv8"
                print(f"[Detector] Loaded YOLOv8 model: {model_name}")
            except Exception as e:
                print(f"[Detector] YOLOv8 init failed ({e}), falling back to OpenCV HOG.")
                self.init_hog()
        else:
            print("[Detector] Ultralytics library not found, initializing OpenCV HOG detector.")
            self.init_hog()

    def init_hog(self):
        self.hog_detector = cv2.HOGDescriptor()
        self.hog_detector.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        self.backend_type = "OpenCV HOG"

    def detect(self, frame: np.ndarray):
        """
        Detect people in frame.
        Returns list of bounding boxes: [(startX, startY, endX, endY, confidence), ...]
        """
        detections = []
        if frame is None:
            return detections

        height, width = frame.shape[:2]

        if self.backend_type == "YOLOv8" and self.yolo_model is not None:
            results = self.yolo_model(frame, classes=[0], conf=self.conf_threshold, verbose=False)
            for r in results:
                boxes = r.boxes
                for box in boxes:
                    xyxy = box.xyxy[0].cpu().numpy()
                    conf = float(box.conf[0].cpu().numpy())
                    startX, startY, endX, endY = int(xyxy[0]), int(xyxy[1]), int(xyxy[2]), int(xyxy[3])
                    detections.append((startX, startY, endX, endY, conf))

        elif self.hog_detector is not None:
            # Resize for fast HOG processing
            scale_ratio = 640.0 / max(width, 1)
            small_frame = cv2.resize(frame, (640, int(height * scale_ratio)))
            
            rects, weights = self.hog_detector.detectMultiScale(
                small_frame, winStride=(4, 4), padding=(8, 8), scale=1.05
            )

            for (x, y, w, h), weight in zip(rects, weights):
                if weight > 0.2:
                    startX = int(x / scale_ratio)
                    startY = int(y / scale_ratio)
                    endX = int((x + w) / scale_ratio)
                    endY = int((y + h) / scale_ratio)
                    detections.append((startX, startY, endX, endY, float(weight)))

        return detections


def draw_counter_overlay(
    frame: np.ndarray,
    tracked_objects: dict,
    tracker,
    in_count: int,
    out_count: int,
    occupancy: int,
    fps: float,
    orientation: str = "horizontal",
    line_pos: float = 0.5,
) -> np.ndarray:
    """
    Renders AI visual overlays on OpenCV image frame:
    - Bounding boxes with Person ID tags
    - Track movement trajectories
    - Virtual Counting Line (Horizontal or Vertical) with direction arrows
    - Heads-Up Display (HUD) counter statistics panel
    """
    h, w = frame.shape[:2]
    overlay = frame.copy()

    # Draw virtual crossing line
    if orientation == "horizontal":
        line_y = int(h * line_pos)
        cv2.line(overlay, (0, line_y), (w, line_y), (0, 255, 255), 3)
        cv2.putText(overlay, "IN v", (20, line_y - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        cv2.putText(overlay, "OUT ^", (20, line_y + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 100, 255), 2)
    else:
        line_x = int(w * line_pos)
        cv2.line(overlay, (line_x, 0), (line_x, h), (0, 255, 255), 3)
        cv2.putText(overlay, "IN >", (line_x + 10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        cv2.putText(overlay, "< OUT", (line_x - 80, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 100, 255), 2)

    # Draw tracked people
    for obj_id, (cx, cy, x1, y1, x2, y2) in tracked_objects.items():
        is_counted = obj_id in tracker.counted_ids
        color = (0, 255, 0) if not is_counted else (200, 200, 200)

        # Draw bounding box
        cv2.rectangle(overlay, (x1, y1), (x2, y2), color, 2)
        cv2.circle(overlay, (cx, cy), 5, (0, 0, 255), -1)

        # Label tag
        label = f"Person #{obj_id}"
        cv2.putText(
            overlay,
            label,
            (x1, max(y1 - 8, 15)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (255, 255, 255),
            1,
            cv2.LINE_AA,
        )

        # Draw trajectory history line
        if obj_id in tracker.history:
            pts = tracker.history[obj_id]
            for i in range(1, len(pts)):
                cv2.line(overlay, pts[i - 1], pts[i], (255, 255, 0), 2)

    # Draw top HUD statistics panel
    hud_bg = np.zeros((60, w, 3), dtype=np.uint8)
    cv2.rectangle(hud_bg, (0, 0), (w, 60), (15, 23, 42), -1)
    
    # Blending HUD top panel
    frame[0:60, 0:w] = cv2.addWeighted(frame[0:60, 0:w], 0.3, hud_bg, 0.7, 0)

    stats_text = f"IN: {in_count}   OUT: {out_count}   OCCUPANCY: {occupancy}   FPS: {fps:.1f}"
    cv2.putText(
        frame,
        stats_text,
        (20, 38),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (255, 255, 255),
        2,
        cv2.LINE_AA,
    )

    return overlay
