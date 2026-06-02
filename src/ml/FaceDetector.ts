import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';

let model: blazeface.BlazeFaceModel | null = null;

export async function initTF(): Promise<void> {
  await tf.ready();
  model = await blazeface.load();
  const dummy = tf.zeros([128, 128, 3]) as tf.Tensor3D;
  await model.estimateFaces(dummy, false);
  dummy.dispose();
  console.log('BlazeFace model loaded and warmed up');
}

export async function detectFace(tensor: tf.Tensor3D): Promise<blazeface.NormalizedFace[]> {
  if (!model) throw new Error('Model not loaded');
  return await model.estimateFaces(tensor, false);
}

export function extractEmbedding(face: blazeface.NormalizedFace): number[] {
  // Extract rich embedding from face detection
  const landmarks = face.landmarks as number[][];
  const topLeft = face.topLeft as number[];
  const bottomRight = face.bottomRight as number[];
  
  // Calculate face dimensions
  const faceWidth = bottomRight[0] - topLeft[0];
  const faceHeight = bottomRight[1] - topLeft[1];
  const faceCenterX = (topLeft[0] + bottomRight[0]) / 2;
  const faceCenterY = (topLeft[1] + bottomRight[1]) / 2;

  // Normalize landmarks relative to face size and position
  const normalizedLandmarks = landmarks.map(lm => [
    (lm[0] - faceCenterX) / faceWidth,
    (lm[1] - faceCenterY) / faceHeight,
  ]).flat();

  // Add shape ratios as additional features
  const aspectRatio = faceWidth / faceHeight;
  
  // Inter-landmark distances (creates more distinctive features)
  const distances: number[] = [];
  for (let i = 0; i < landmarks.length; i++) {
    for (let j = i + 1; j < landmarks.length; j++) {
      const dx = (landmarks[i][0] - landmarks[j][0]) / faceWidth;
      const dy = (landmarks[i][1] - landmarks[j][1]) / faceHeight;
      distances.push(Math.sqrt(dx * dx + dy * dy));
    }
  }

  return [...normalizedLandmarks, aspectRatio, ...distances];
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function isMatch(e1: number[], e2: number[]): boolean {
  const score = cosineSimilarity(e1, e2);
  console.log('Similarity score:', score.toFixed(3));
  return score >= 0.65;
}