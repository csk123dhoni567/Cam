import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';
import { BoundingBox } from '../types';

let modelInstance: cocoSsd.ObjectDetection | null = null;
let isLoadingModel = false;

export async function initPersonDetector(): Promise<cocoSsd.ObjectDetection | null> {
  if (modelInstance) return modelInstance;
  if (isLoadingModel) return null;

  try {
    isLoadingModel = true;
    console.log('Loading COCO-SSD Person Detection Model...');
    modelInstance = await cocoSsd.load({
      base: 'lite_mobilenet_v2',
    });
    console.log('COCO-SSD Model Loaded Successfully!');
    isLoadingModel = false;
    return modelInstance;
  } catch (err) {
    console.error('Failed to load TensorFlow COCO-SSD model:', err);
    isLoadingModel = false;
    return null;
  }
}

export async function detectPersonsInVideo(
  videoElement: HTMLVideoElement,
  minConfidence = 0.4
): Promise<Array<{ bbox: BoundingBox; confidence: number }>> {
  if (!modelInstance) {
    await initPersonDetector();
  }

  if (!modelInstance || videoElement.readyState < 2 || videoElement.paused) {
    return [];
  }

  try {
    const predictions = await modelInstance.detect(videoElement, 10, minConfidence);

    // Filter strictly for class === 'person'
    const personDetections = predictions
      .filter((pred) => pred.class === 'person' && pred.score >= minConfidence)
      .map((pred) => {
        const [x, y, width, height] = pred.bbox;
        return {
          bbox: { x, y, width, height },
          confidence: pred.score,
        };
      });

    return personDetections;
  } catch (err) {
    console.warn('Error running object detection on video frame:', err);
    return [];
  }
}

// Generate realistic CCTV pedestrian motion simulation for sample feeds or testing
export class CCTVFeedSimulator {
  private simulatedPeople: Array<{
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    width: number;
    height: number;
    confidence: number;
  }> = [];

  constructor() {
    this.seedPeople();
  }

  private seedPeople() {
    this.simulatedPeople = [
      { id: 1, x: 50, y: 180, vx: 2.2, vy: 0.1, width: 70, height: 160, confidence: 0.94 },
      { id: 2, x: 550, y: 220, vx: -1.8, vy: -0.2, width: 65, height: 150, confidence: 0.91 },
      { id: 3, x: 120, y: 290, vx: 1.5, vy: -0.1, width: 75, height: 170, confidence: 0.96 },
    ];
  }

  public getNextFrameDetections(
    canvasWidth: number,
    canvasHeight: number
  ): Array<{ bbox: BoundingBox; confidence: number }> {
    const w = canvasWidth || 640;
    const h = canvasHeight || 480;

    return this.simulatedPeople.map((p) => {
      // Move person along trajectory
      p.x += p.vx;
      p.y += p.vy;

      // Wrap around or bounce at boundary to create continuous walk-through doorway
      if (p.x > w + 80) {
        p.x = -80;
        p.y = 150 + Math.random() * (h - 250);
        p.vx = 1.8 + Math.random() * 1.2;
      } else if (p.x < -80) {
        p.x = w + 80;
        p.y = 150 + Math.random() * (h - 250);
        p.vx = -(1.8 + Math.random() * 1.2);
      }

      return {
        bbox: {
          x: Math.max(0, p.x),
          y: Math.max(0, p.y),
          width: p.width,
          height: p.height,
        },
        confidence: p.confidence,
      };
    });
  }
}
