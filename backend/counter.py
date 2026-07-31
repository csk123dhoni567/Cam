import time
import math
import numpy as np
from typing import List, Tuple, Dict, Optional, Set, Any
from dataclasses import dataclass, field


@dataclass
class LineCrossingEvent:
    id: str
    track_id: int
    direction: str  # 'IN' or 'OUT'
    timestamp: float
    confidence: float
    camera_name: str
    occupancy_after: int
    crossing_point: Tuple[int, int]


class LineCrossingCounter:
    """
    High-accuracy Line Crossing Counter for CCTV & Video Streams.
    Features:
    - Geometric line-segment intersection using 2D vector cross-products.
    - Configurable orientations (horizontal, vertical, or arbitrary 2-point line (x1, y1) -> (x2, y2)).
    - Hysteresis band to prevent false counts caused by bounding-box jitter or standing near the threshold line.
    - Directional vector analysis (identifies IN vs OUT movement).
    - De-duplication memory with track-ID locking & configurable reset timeout.
    - Real-time occupancy tracking & event logging.
    """

    def __init__(
        self,
        orientation: str = "horizontal",
        position: float = 0.5,
        hysteresis: int = 15,
        camera_name: str = "Doorway CCTV",
    ):
        self.orientation = orientation  # 'horizontal', 'vertical', or 'custom'
        self.position = position  # 0.0 to 1.0
        self.hysteresis = hysteresis  # pixel offset buffer
        self.camera_name = camera_name

        # Custom 2-point line coordinates (x1, y1, x2, y2)
        self.custom_line: Optional[Tuple[int, int, int, int]] = None

        # Counter totals
        self.in_count: int = 0
        self.out_count: int = 0
        self.occupancy: int = 0

        # Memory of tracked IDs already counted: track_id -> last_crossing_time
        self.counted_tracks: Dict[int, float] = {}
        # Cooldown period in seconds before a person ID can trigger a crossing again (if reassigned)
        self.cooldown_seconds: float = 5.0

        # Detailed event log history
        self.events: List[LineCrossingEvent] = []

    def set_line(
        self,
        orientation: str = "horizontal",
        position: float = 0.5,
        hysteresis: int = 15,
        custom_points: Optional[Tuple[int, int, int, int]] = None,
    ):
        """Update counting line geometry configuration."""
        self.orientation = orientation
        self.position = max(0.01, min(0.99, position))
        self.hysteresis = max(1, hysteresis)
        if custom_points and len(custom_points) == 4:
            self.custom_line = custom_points
        else:
            self.custom_line = None

    def get_line_coords(self, width: int, height: int) -> Tuple[Tuple[int, int], Tuple[int, int]]:
        """Calculate line start and end pixel coordinates given video frame dimensions."""
        if self.custom_line:
            x1, y1, x2, y2 = self.custom_line
            return (x1, y1), (x2, y2)

        if self.orientation == "horizontal":
            line_y = int(height * self.position)
            return (0, line_y), (width, line_y)
        else:  # 'vertical'
            line_x = int(width * self.position)
            return (line_x, 0), (line_x, height)

    @staticmethod
    def _ccw(A: Tuple[int, int], B: Tuple[int, int], C: Tuple[int, int]) -> bool:
        """Determines if three points are listed in counter-clockwise order."""
        return (C[1] - A[1]) * (B[0] - A[0]) > (B[1] - A[1]) * (C[0] - A[0])

    @staticmethod
    def _segments_intersect(
        A: Tuple[int, int], B: Tuple[int, int], C: Tuple[int, int], D: Tuple[int, int]
    ) -> bool:
        """Returns True if line segment AB intersects line segment CD."""
        return (
            LineCrossingCounter._ccw(A, C, D) != LineCrossingCounter._ccw(B, C, D)
            and LineCrossingCounter._ccw(A, B, C) != LineCrossingCounter._ccw(A, B, D)
        )

    @staticmethod
    def _cross_product_2d(v1: Tuple[float, float], v2: Tuple[float, float]) -> float:
        """Computes 2D vector cross product v1_x * v2_y - v1_y * v2_x."""
        return v1[0] * v2[1] - v1[1] * v2[0]

    def check_crossing(
        self,
        track_id: int,
        history: List[Tuple[int, int]],
        width: int,
        height: int,
        confidence: float = 0.90,
    ) -> Optional[str]:
        """
        Evaluates track centroid movement trajectory against threshold line.
        Returns 'IN', 'OUT', or None.
        """
        now = time.time()

        # Check anti-duplication cooldown
        if track_id in self.counted_tracks:
            if now - self.counted_tracks[track_id] < self.cooldown_seconds:
                return None

        # Require minimum trajectory history length (at least 3 positions)
        if not history or len(history) < 3:
            return None

        p_prev = history[-3]  # Previous position
        p_curr = history[-1]  # Current position

        (l1, l2) = self.get_line_coords(width, height)

        if self.orientation == "horizontal":
            line_y = l1[1]
            prev_y, curr_y = p_prev[1], p_curr[1]

            # Check hysteresis boundaries to prevent noise oscillation
            # Top-to-Bottom crossing -> 'IN'
            if prev_y < (line_y - self.hysteresis) and curr_y > (line_y + self.hysteresis):
                direction = "IN"
            # Bottom-to-Top crossing -> 'OUT'
            elif prev_y > (line_y + self.hysteresis) and curr_y < (line_y - self.hysteresis):
                direction = "OUT"
            else:
                direction = None

        elif self.orientation == "vertical":
            line_x = l1[0]
            prev_x, curr_x = p_prev[0], p_curr[0]

            # Left-to-Right crossing -> 'IN'
            if prev_x < (line_x - self.hysteresis) and curr_x > (line_x + self.hysteresis):
                direction = "IN"
            # Right-to-Left crossing -> 'OUT'
            elif prev_x > (line_x + self.hysteresis) and curr_x < (line_x - self.hysteresis):
                direction = "OUT"
            else:
                direction = None

        else:
            # Custom line segment intersection using 2D cross-product
            if self._segments_intersect(p_prev, p_curr, l1, l2):
                # Vector along threshold line: L = l2 - l1
                line_vec = (l2[0] - l1[0], l2[1] - l1[1])
                # Movement vector: M = p_curr - p_prev
                move_vec = (p_curr[0] - p_prev[0], p_curr[1] - p_prev[1])

                cp = self._cross_product_2d(line_vec, move_vec)
                direction = "IN" if cp > 0 else "OUT"
            else:
                direction = None

        if direction:
            # Lock track_id to avoid multi-counting
            self.counted_tracks[track_id] = now

            # Update totals
            if direction == "IN":
                self.in_count += 1
                self.occupancy += 1
            else:
                self.out_count += 1
                self.occupancy = max(0, self.occupancy - 1)

            # Record event log
            event = LineCrossingEvent(
                id=f"evt-{int(now * 1000)}-{track_id}",
                track_id=track_id,
                direction=direction,
                timestamp=now,
                confidence=confidence,
                camera_name=self.camera_name,
                occupancy_after=self.occupancy,
                crossing_point=p_curr,
            )
            self.events.append(event)
            if len(self.events) > 200:
                self.events.pop(0)

            return direction

        return None

    def update_tracks(
        self,
        tracks_dict: Dict[int, Tuple[int, int, int, int, int, int]],
        history_map: Dict[int, List[Tuple[int, int]]],
        width: int,
        height: int,
    ) -> List[LineCrossingEvent]:
        """
        Process a dictionary of current active tracks from the tracker.
        Returns list of newly detected crossing events in this frame.
        """
        new_events = []
        for track_id, (cx, cy, x1, y1, x2, y2) in tracks_dict.items():
            hist = history_map.get(track_id, [])
            crossing = self.check_crossing(track_id, hist, width, height)
            if crossing:
                new_events.append(self.events[-1])
        return new_events

    def reset(self):
        """Reset totals, track locks, and event history."""
        self.in_count = 0
        self.out_count = 0
        self.occupancy = 0
        self.counted_tracks.clear()
        self.events.clear()

    def get_stats(self) -> Dict[str, Any]:
        """Get summary stats."""
        return {
            "inCount": self.in_count,
            "outCount": self.out_count,
            "occupancy": self.occupancy,
            "cameraName": self.camera_name,
            "orientation": self.orientation,
            "position": self.position,
        }
