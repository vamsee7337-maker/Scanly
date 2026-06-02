export interface EyeLandmarks {
  leftEye: number[][];
  rightEye: number[][];
}

export function getEyeAspectRatio(eyePoints: number[][]): number {
  if (eyePoints.length < 6) return 1;
  
  const vertical1 = distance(eyePoints[1], eyePoints[5]);
  const vertical2 = distance(eyePoints[2], eyePoints[4]);
  const horizontal = distance(eyePoints[0], eyePoints[3]);
  
  return (vertical1 + vertical2) / (2.0 * horizontal);
}

function distance(a: number[], b: number[]): number {
  return Math.sqrt(
    Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2)
  );
}

export const BLINK_THRESHOLD = 0.25;
export const BLINK_FRAMES = 2;

export class LivenessChecker {
  private blinkCount = 0;
  private lastEAR = 1.0;
  private isBlinking = false;
  private frameCount = 0;

  update(ear: number): void {
    if (ear < BLINK_THRESHOLD && !this.isBlinking) {
      this.isBlinking = true;
    } else if (ear >= BLINK_THRESHOLD && this.isBlinking) {
      this.isBlinking = false;
      this.blinkCount++;
    }
    this.lastEAR = ear;
    this.frameCount++;
  }

  getBlinkCount(): number {
    return this.blinkCount;
  }

  isLive(): boolean {
    return this.blinkCount >= 1;
  }

  reset(): void {
    this.blinkCount = 0;
    this.lastEAR = 1.0;
    this.isBlinking = false;
    this.frameCount = 0;
  }
}