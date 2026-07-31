import math
import numpy as np
from collections import OrderedDict
from enum import Enum
from typing import List, Tuple, Dict, Optional, Set


class TrackState(Enum):
    New = 0
    Tracked = 1
    Lost = 2
    Removed = 3


class STrack:
    """
    ByteTrack Single Tracklet (STrack).
    Maintains bounding box state, motion velocity, confidence score,
    tracking state (Tracked/Lost/Removed), and centroid trajectory history.
    """

    _count = 0

    def __init__(self, tlbr: Tuple[float, float, float, float], score: float = 0.9):
        # tlbr: (startX, startY, endX, endY)
        self.tlbr = np.asarray(tlbr, dtype=np.float32)
        self.score = float(score)

        STrack._count += 1
        self.track_id = STrack._count
        self.state = TrackState.New
        self.is_activated = False

        self.frame_id = 0
        self.start_frame = 0
        self.tracklet_len = 0
        self.time_since_update = 0

        # Motion model (centroid & velocity [vx, vy])
        cx = (self.tlbr[0] + self.tlbr[2]) / 2.0
        cy = (self.tlbr[1] + self.tlbr[3]) / 2.0
        self.cx = cx
        self.cy = cy
        self.vx = 0.0
        self.vy = 0.0

        # Trajectory history of centroids [(cx, cy), ...]
        self.history: List[Tuple[int, int]] = [(int(cx), int(cy))]

    @property
    def width(self) -> float:
        return max(1.0, self.tlbr[2] - self.tlbr[0])

    @property
    def height(self) -> float:
        return max(1.0, self.tlbr[3] - self.tlbr[1])

    def predict(self):
        """Estimate next bounding box position using linear motion prediction model."""
        if self.state != TrackState.Tracked:
            self.vx *= 0.8
            self.vy *= 0.8

        self.cx += self.vx
        self.cy += self.vy

        w, h = self.width, self.height
        self.tlbr = np.array([
            self.cx - w / 2.0,
            self.cy - h / 2.0,
            self.cx + w / 2.0,
            self.cy + h / 2.0
        ], dtype=np.float32)

    def activate(self, frame_id: int):
        self.state = TrackState.Tracked
        self.is_activated = True
        self.frame_id = frame_id
        self.start_frame = frame_id
        self.time_since_update = 0

    def re_activate(self, new_track: 'STrack', frame_id: int, new_id: bool = False):
        new_cx = (new_track.tlbr[0] + new_track.tlbr[2]) / 2.0
        new_cy = (new_track.tlbr[1] + new_track.tlbr[3]) / 2.0

        # Update velocity estimate
        self.vx = 0.6 * self.vx + 0.4 * (new_cx - self.cx)
        self.vy = 0.6 * self.vy + 0.4 * (new_cy - self.cy)

        self.cx = new_cx
        self.cy = new_cy
        self.tlbr = new_track.tlbr
        self.score = new_track.score

        self.state = TrackState.Tracked
        self.is_activated = True
        self.frame_id = frame_id
        self.time_since_update = 0
        self.tracklet_len += 1

        if new_id:
            STrack._count += 1
            self.track_id = STrack._count

        self.history.append((int(self.cx), int(self.cy)))
        if len(self.history) > 40:
            self.history.pop(0)

    def update(self, new_track: 'STrack', frame_id: int):
        self.re_activate(new_track, frame_id, new_id=False)

    def mark_lost(self):
        self.state = TrackState.Lost

    def mark_removed(self):
        self.state = TrackState.Removed


def calc_iou_matrix(atlbrs: List[np.ndarray], btlbrs: List[np.ndarray]) -> np.ndarray:
    """Computes pairwise IoU distance matrix between two lists of bounding boxes."""
    if len(atlbrs) == 0 or len(btlbrs) == 0:
        return np.zeros((len(atlbrs), len(btlbrs)), dtype=np.float32)

    a_boxes = np.ascontiguousarray(atlbrs, dtype=np.float32)
    b_boxes = np.ascontiguousarray(btlbrs, dtype=np.float32)

    a_area = (a_boxes[:, 2] - a_boxes[:, 0]) * (a_boxes[:, 3] - a_boxes[:, 1])
    b_area = (b_boxes[:, 2] - b_boxes[:, 0]) * (b_boxes[:, 3] - b_boxes[:, 1])

    iw = np.maximum(
        0.0,
        np.minimum(a_boxes[:, None, 2], b_boxes[:, 2]) - np.maximum(a_boxes[:, None, 0], b_boxes[:, 0])
    )
    ih = np.maximum(
        0.0,
        np.minimum(a_boxes[:, None, 3], b_boxes[:, 3]) - np.maximum(a_boxes[:, None, 1], b_boxes[:, 1])
    )

    intersection = iw * ih
    union = a_area[:, None] + b_area[None, :] - intersection
    iou = intersection / np.maximum(union, 1e-6)

    # Return IoU distance (1 - IoU)
    return 1.0 - iou


def linear_assignment(cost_matrix: np.ndarray, thresh: float) -> Tuple[List[Tuple[int, int]], List[int], List[int]]:
    """
    Greedy / Hungarian bipartite matching algorithm for IoU distance matrix association.
    Returns: (matches, unmatched_a, unmatched_b)
    """
    if cost_matrix.size == 0:
        return [], list(range(cost_matrix.shape[0])), list(range(cost_matrix.shape[1]))

    matches = []
    unmatched_a = set(range(cost_matrix.shape[0]))
    unmatched_b = set(range(cost_matrix.shape[1]))

    # Flatten and sort pairs by lowest distance cost
    rows, cols = np.where(cost_matrix <= thresh)
    sorted_indices = np.argsort(cost_matrix[rows, cols])

    for idx in sorted_indices:
        r, c = rows[idx], cols[idx]
        if r in unmatched_a and c in unmatched_b:
            matches.append((r, c))
            unmatched_a.remove(r)
            unmatched_b.remove(c)

    return matches, list(unmatched_a), list(unmatched_b)


class BYTETracker:
    """
    BYTETracker: High-performance ByteTrack algorithm for multi-person tracking.
    Uses two-stage association (D_high for high score detections, D_low for occluded/low score detections)
    to maintain consistent person identities across frames.
    """

    def __init__(
        self,
        track_thresh: float = 0.45,
        high_thresh: float = 0.60,
        match_thresh: float = 0.80,
        track_buffer: int = 30,
    ):
        self.track_thresh = track_thresh
        self.high_thresh = high_thresh
        self.match_thresh = match_thresh
        self.buffer_size = track_buffer

        self.tracked_stracks: List[STrack] = []
        self.lost_stracks: List[STrack] = []
        self.removed_stracks: List[STrack] = []

        self.frame_id = 0

        # Legacy compatibility structures for drawing & counting API
        self.objects: OrderedDict = OrderedDict()  # ID -> (cx, cy)
        self.disappeared: OrderedDict = OrderedDict()  # ID -> frames lost
        self.history: OrderedDict = OrderedDict()  # ID -> list of centroid tuples
        self.counted_ids: Set[int] = set()  # Set of track IDs already counted

    def reset(self):
        self.tracked_stracks.clear()
        self.lost_stracks.clear()
        self.removed_stracks.clear()
        self.frame_id = 0
        self.objects.clear()
        self.disappeared.clear()
        self.history.clear()
        self.counted_ids.clear()
        STrack._count = 0

    def update(self, rects: List) -> Dict[int, Tuple[int, int, int, int, int, int]]:
        """
        Updates tracklets using ByteTrack two-stage association.
        Input rects: list of [(x1, y1, x2, y2)] or [(x1, y1, x2, y2, score)]
        Returns dict of {track_id: (cx, cy, x1, y1, x2, y2)}
        """
        self.frame_id += 1
        activated_stracks = []
        refind_stracks = []
        lost_stracks = []
        removed_stracks = []

        # Parse input bounding boxes into STrack instances
        detections: List[STrack] = []
        detections_low: List[STrack] = []

        for rect in rects:
            if len(rect) >= 5:
                x1, y1, x2, y2, score = rect[:5]
            else:
                x1, y1, x2, y2 = rect[:4]
                score = 0.85

            strack = STrack((x1, y1, x2, y2), score)
            if score >= self.track_thresh:
                detections.append(strack)
            else:
                detections_low.append(strack)

        # Separate tracked vs lost tracks
        unconfirmed = []
        tracked_stracks = []
        for track in self.tracked_stracks:
            if not track.is_activated:
                unconfirmed.append(track)
            else:
                tracked_stracks.append(track)

        # Predict motion for active tracks
        strack_pool = tracked_stracks + self.lost_stracks
        for strack in strack_pool:
            strack.predict()

        # STEP 1: First Association with High Confidence Detections (D_high)
        d_high_boxes = [d.tlbr for d in detections]
        track_boxes = [t.tlbr for t in strack_pool]

        d_mat1 = calc_iou_matrix(track_boxes, d_high_boxes)
        matches1, u_track1, u_det1 = linear_assignment(d_mat1, thresh=self.match_thresh)

        for itr, idet in matches1:
            track = strack_pool[itr]
            det = detections[idet]
            if track.state == TrackState.Tracked:
                track.update(det, self.frame_id)
                activated_stracks.append(track)
            else:
                track.re_activate(det, self.frame_id, new_id=False)
                refind_stracks.append(track)

        # STEP 2: Second Association with Low Confidence Detections (D_low) for remaining tracks
        r_strack_pool = [strack_pool[i] for i in u_track1 if strack_pool[i].state == TrackState.Tracked]
        d_low_boxes = [d.tlbr for d in detections_low]

        d_mat2 = calc_iou_matrix([t.tlbr for t in r_strack_pool], d_low_boxes)
        matches2, u_track2, _ = linear_assignment(d_mat2, thresh=0.50)

        for itr, idet in matches2:
            track = r_strack_pool[itr]
            det = detections_low[idet]
            track.update(det, self.frame_id)
            activated_stracks.append(track)

        # Unmatched tracks from Step 2 go to Lost state
        for idx in u_track2:
            track = r_strack_pool[idx]
            if track.state != TrackState.Lost:
                track.mark_lost()
                lost_stracks.append(track)

        # STEP 3: Association for Unconfirmed Tracks with remaining D_high
        detections_rem = [detections[i] for i in u_det1]
        d_mat3 = calc_iou_matrix([t.tlbr for t in unconfirmed], [d.tlbr for d in detections_rem])
        matches3, u_unconfirmed, u_det_final = linear_assignment(d_mat3, thresh=0.70)

        for itr, idet in matches3:
            unconfirmed[itr].update(detections_rem[idet], self.frame_id)
            activated_stracks.append(unconfirmed[itr])

        for idx in u_unconfirmed:
            track = unconfirmed[idx]
            track.mark_removed()
            removed_stracks.append(track)

        # STEP 4: Initialize New Tracks from remaining unmatched D_high
        for idx in u_det_final:
            track = detections_rem[idx]
            if track.score >= self.high_thresh:
                track.activate(self.frame_id)
                activated_stracks.append(track)

        # STEP 5: Update Track Storage & Remove Stale Tracks
        for track in self.lost_stracks:
            if self.frame_id - track.frame_id > self.buffer_size:
                track.mark_removed()
                removed_stracks.append(track)

        # Re-assemble active tracked list
        self.tracked_stracks = [t for t in self.tracked_stracks if t.state == TrackState.Tracked]
        for t in activated_stracks + refind_stracks:
            if t not in self.tracked_stracks:
                self.tracked_stracks.append(t)

        self.lost_stracks = [t for t in self.lost_stracks if t.state == TrackState.Lost]
        self.lost_stracks.extend(lost_stracks)
        self.lost_stracks = [t for t in self.lost_stracks if t not in self.tracked_stracks and t.state == TrackState.Lost]

        self.removed_stracks.extend(removed_stracks)

        # Update backward compatibility mappings (objects, history, disappeared)
        self.objects.clear()
        self.history.clear()
        self.disappeared.clear()

        results = {}
        for track in self.tracked_stracks:
            tid = track.track_id
            cx, cy = int(track.cx), int(track.cy)
            x1, y1, x2, y2 = map(int, track.tlbr)

            self.objects[tid] = (cx, cy)
            self.history[tid] = track.history
            self.disappeared[tid] = track.time_since_update

            results[tid] = (cx, cy, x1, y1, x2, y2)

        return results

    def check_line_crossing(
        self,
        object_id: int,
        frame_width: int,
        frame_height: int,
        orientation: str = "horizontal",
        line_pos: float = 0.5,
        hysteresis: int = 15,
    ) -> Optional[str]:
        """
        Check if track ID crossed the virtual threshold line.
        Returns 'IN', 'OUT', or None.
        Ensures strict anti-duplicate counting via self.counted_ids.
        """
        if object_id in self.counted_ids or object_id not in self.history:
            return None

        path = self.history[object_id]
        if len(path) < 3:
            return None

        prev_pt = path[-3]
        curr_pt = path[-1]

        if orientation == "horizontal":
            line_y = int(frame_height * line_pos)
            prev_y, curr_y = prev_pt[1], curr_pt[1]

            # Top-to-Bottom crossing (IN)
            if prev_y < (line_y - hysteresis) and curr_y > (line_y + hysteresis):
                self.counted_ids.add(object_id)
                return "IN"
            # Bottom-to-Top crossing (OUT)
            elif prev_y > (line_y + hysteresis) and curr_y < (line_y - hysteresis):
                self.counted_ids.add(object_id)
                return "OUT"

        else:  # Vertical orientation
            line_x = int(frame_width * line_pos)
            prev_x, curr_x = prev_pt[0], curr_pt[0]

            # Left-to-Right crossing (IN)
            if prev_x < (line_x - hysteresis) and curr_x > (line_x + hysteresis):
                self.counted_ids.add(object_id)
                return "IN"
            # Right-to-Left crossing (OUT)
            elif prev_x > (line_x + hysteresis) and curr_x < (line_x - hysteresis):
                self.counted_ids.add(object_id)
                return "OUT"

        return None


# Backward-compatible subclass alias for seamless integration
class CentroidTracker(BYTETracker):
    """CentroidTracker wrapper for ByteTrack multi-object tracking engine."""

    def __init__(self, max_disappeared: int = 30, max_distance: float = 80.0):
        super().__init__(
            track_thresh=0.45,
            high_thresh=0.60,
            match_thresh=0.80,
            track_buffer=max_disappeared,
        )
