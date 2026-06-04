import { NativeModules } from 'react-native';
import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';

const { FaceRecognition } = NativeModules;

let blazeFaceModel: blazeface.BlazeFaceModel | null = null;
let mobileFaceNetLoaded = false;

export async function initTF(): Promise<void> {
  // Load BlazeFace for face detection
  await tf.ready();
  blazeFaceModel = await blazeface.load();
  const dummy = tf.zeros([128, 128, 3]) as tf.Tensor3D;
  await blazeFaceModel.estimateFaces(dummy, false);
  dummy.dispose();
  console.log('BlazeFace loaded');

  // Load MobileFaceNet for recognition
  try {
    await FaceRecognition.loadModel();
    mobileFaceNetLoaded = true;
    console.log('MobileFaceNet loaded successfully');
  } catch (e) {
    console.log('MobileFaceNet not available:', e);
  }
}

export async function detectFace(tensor: tf.Tensor3D): Promise<blazeface.NormalizedFace[]> {
  if (!blazeFaceModel) throw new Error('Model not loaded');
  return await blazeFaceModel.estimateFaces(tensor, false);
}

export async function getEmbeddingFromPath(imagePath: string): Promise<number[]> {
  if (!mobileFaceNetLoaded) return [];
  try {
    const embedding = await FaceRecognition.getEmbedding(imagePath);
    return Array.from(embedding);
  } catch (e) {
    console.log('MobileFaceNet embedding error:', e);
    return [];
  }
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

export function isModelLoaded(): boolean {
  return mobileFaceNetLoaded;
}