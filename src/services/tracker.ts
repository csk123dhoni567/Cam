import { BoundingBox, CountingLineSettings, TrackedPerson } from '../types';

export class ByteTrackerEngine {
  private tracks: Map<number, TrackedPerson> = new Map();
  private nextId = 101;
  private maxDisappearedFrames = 30;
  private maxMatchDistance = 100; // max pixel distance for centroid matching

  // Unique track color palette for clear visual distinction in CCTV
  private colors = [
    '#3b82f6', // blue
    '#10b981', // green
    '#f59e0b', // amber
    '#8b5cf6', // purple
    '#ec4899', // pink
    '#06b6d4', // cyan
    '#f97316', // orange
    '#6366f1', // indigo
  ];

  public update(
    rawDetections: Array<{ bbox: BoundingBox; confidence: number }>,
    frameWidth: number,
    frameHeight: number,
    lineSettings: CountingLineSettings,
    onCrossing: (person: TrackedPerson, direction: 'IN' | 'OUT') => void
  ): TrackedPerson[] {
    const now = Date.now();

    // 1. Convert detections to centroids
    const currentDetections = rawDetections.map((d) => ({
      bbox: d.bbox,
      confidence: d.confidence,
      center: {
        x: d.bbox.x + d.bbox.width / 2,
        y: d.bbox.y + d.bbox.height / 2,
      },
      matched: false,
    }));

    // 2. Distance matrix & Hungarian-like greedy matching with existing active tracks
    const activeTrackIds = Array.from(this.tracks.keys());
    const matchedTrackIds = new Set<number>();

    for (const det of currentDetections) {
      let minDist = Infinity;
      let bestTrackId: number | null = null;

      for (const id of activeTrackIds) {
        if (matchedTrackIds.has(id)) continue;
        const track = this.tracks.get(id)!;

        // Calculate distance from track's last center
        const dx = det.center.x - track.center.x;
        const dy = det.center.y - track.center.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < minDist && dist <= this.maxMatchDistance) {
          minDist = dist;
          bestTrackId = id;
        }
      }

      if (bestTrackId !== null) {
        // Update matched track
        matchedTrackIds.add(bestTrackId);
        det.matched = true;
        const track = this.tracks.get(bestTrackId)!;

        const prevCenter = { ...track.center };
        track.bbox = det.bbox;
        track.center = det.center;
        track.confidence = det.confidence;
        track.lastSeen = now;
        track.history.push({ x: det.center.x, y: det.center.y, timestamp: now });

        // Keep last 25 historical points for movement trail & direction analysis
        if (track.history.length > 25) {
          track.history.shift();
        }

        // Check line crossing if not counted yet
        if (!track.counted) {
          this.checkLineCrossing(
            track,
            prevCenter,
            det.center,
            frameWidth,
            frameHeight,
            lineSettings,
            onCrossing
          );
        }
      }
    }

    // 3. Create new tracks for unmatched detections
    for (const det of currentDetections) {
      if (!det.matched) {
        const id = this.nextId++;
        const color = this.colors[id % this.colors.length];
        const newTrack: TrackedPerson = {
          id,
          bbox: det.bbox,
          center: det.center,
          history: [{ x: det.center.x, y: det.center.y, timestamp: now }],
          confidence: det.confidence,
          class: 'person',
          direction: 'UNKNOWN',
          counted: false,
          firstSeen: now,
          lastSeen: now,
          color,
        };
        this.tracks.set(id, newTrack);
      }
    }

    // 4. Clean up stale tracks that disappeared
    for (const [id, track] of Array.from(this.tracks.entries())) {
      if (now - track.lastSeen > this.maxDisappearedFrames * 33) {
        this.tracks.delete(id);
      }
    }

    return Array.from(this.tracks.values());
  }

  private checkLineCrossing(
    track: TrackedPerson,
    prevCenter: { x: number; y: number },
    currCenter: { x: number; y: number },
    frameWidth: number,
    frameHeight: number,
    lineSettings: CountingLineSettings,
    onCrossing: (person: TrackedPerson, direction: 'IN' | 'OUT') => void
  ) {
    const isVertical = lineSettings.orientation === 'vertical';

    if (isVertical) {
      const lineX = frameWidth * (lineSettings.positionPercent / 100);
      const buffer = lineSettings.triggerSensitivity || 5;

      // Check if trajectory crossed vertical line
      const crossedLeftToRight = prevCenter.x < lineX - buffer && currCenter.x >= lineX;
      const crossedRightToLeft = prevCenter.x > lineX + buffer && currCenter.x <= lineX;

      if (crossedLeftToRight || crossedRightToLeft) {
        track.counted = true;
        let direction: 'IN' | 'OUT' = crossedLeftToRight ? 'IN' : 'OUT';

        if (lineSettings.invertDirection) {
          direction = direction === 'IN' ? 'OUT' : 'IN';
        }

        track.direction = direction;
        onCrossing(track, direction);
      }
    } else {
      // Horizontal counting line
      const lineY = frameHeight * (lineSettings.positionPercent / 100);
      const buffer = lineSettings.triggerSensitivity || 5;

      const crossedTopToBottom = prevCenter.y < lineY - buffer && currCenter.y >= lineY;
      const crossedBottomToTop = prevCenter.y > lineY + buffer && currCenter.y <= lineY;

      if (crossedTopToBottom || crossedBottomToTop) {
        track.counted = true;
        let direction: 'IN' | 'OUT' = crossedTopToBottom ? 'IN' : 'OUT';

        if (lineSettings.invertDirection) {
          direction = direction === 'IN' ? 'OUT' : 'IN';
        }

        track.direction = direction;
        onCrossing(track, direction);
      }
    }
  }

  public reset() {
    this.tracks.clear();
    this.nextId = 101;
  }
}
