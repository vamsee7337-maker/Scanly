import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native';
import { CameraView } from 'expo-camera';
import { detectFace, getEmbeddingFromPath, cosineSimilarity } from '../ml/FaceDetector';
import { getAllEmployees, logAttendance } from '../database/Database';
import * as tf from '@tensorflow/tfjs';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';

type AuthStatus = 'idle' | 'step1' | 'step2' | 'matching' | 'success' | 'fail';

export default function AuthScreen({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<AuthStatus>('idle');
  const [statusText, setStatusText] = useState('Tap Start to authenticate');
  const [step, setStep] = useState(0);
  const cameraRef = useRef<CameraView>(null);
  const startTimeRef = useRef<number>(0);

  async function captureAndGetEmbedding(): Promise<number[]> {
    const photo = await cameraRef.current!.takePictureAsync({
      quality: 0.8,
      skipProcessing: true,
      base64: true,
    });
    if (!photo?.uri) throw new Error('No photo captured');

    // Try MobileFaceNet first
    const mobileEmbedding = await getEmbeddingFromPath(photo.uri);
    if (mobileEmbedding.length > 0) {
      console.log('Using MobileFaceNet embedding');
      return mobileEmbedding;
    }

    // Fallback to BlazeFace
    console.log('Falling back to BlazeFace');
    if (!photo.base64) throw new Error('No image data');
    const imageBuffer = tf.util.encodeString(photo.base64, 'base64');
    const imageTensor = decodeJpeg(imageBuffer, 3) as tf.Tensor3D;
    const resized = tf.image.resizeBilinear(imageTensor, [128, 128]) as tf.Tensor3D;
    imageTensor.dispose();
    const faces = await detectFace(resized);
    resized.dispose();
    if (faces.length === 0) return [];
    const landmarks = faces[0].landmarks as number[][];
    return landmarks.flat();
  }

  async function handleStart() {
    startTimeRef.current = Date.now();
    try {
      setStatus('step1');
      setStatusText('Step 1: Keep your eyes OPEN...');
      setStep(1);
      await new Promise(r => setTimeout(r, 800));

      const emb1 = await captureAndGetEmbedding();
      if (emb1.length === 0) {
        setStatus('fail');
        setStatusText('No face detected. Try again.');
        return;
      }

      setStatus('step2');
      setStatusText('Step 2: Now BLINK your eyes!');
      setStep(2);
      await new Promise(r => setTimeout(r, 800));

      const emb2 = await captureAndGetEmbedding();
      if (emb2.length === 0) {
        setStatus('fail');
        setStatusText('No face detected. Try again.');
        return;
      }

      const livenessSim = cosineSimilarity(emb1, emb2);
      console.log('Liveness similarity:', livenessSim.toFixed(4));
      const livenessPass = livenessSim < 0.99999;

      if (!livenessPass) {
        setStatus('fail');
        setStatusText('Liveness failed. Please blink clearly.');
        return;
      }

      setStatus('matching');
      setStatusText('Liveness confirmed! Matching face...');

      const employees = await getAllEmployees();
      if (employees.length === 0) {
        setStatus('fail');
        setStatusText('No employees enrolled yet.');
        return;
      }

      let bestMatch = { name: '', id: '', score: 0 };
      for (const emp of employees) {
        const stored: number[] = JSON.parse(emp.embedding);
        const score = cosineSimilarity(emb1, stored);
        console.log(`Score for ${emp.name}:`, score.toFixed(3));
        if (score > bestMatch.score) {
          bestMatch = { name: emp.name, id: emp.employee_id, score };
        }
      }

      const totalTime = ((Date.now() - startTimeRef.current) / 1000).toFixed(2);

      if (bestMatch.score >= 0.6) {
        await logAttendance(bestMatch.id);
        setStatus('success');
        setStatusText(`Welcome, ${bestMatch.name}! (${totalTime}s)`);
      } else {
        setStatus('fail');
        setStatusText(`Face not recognized (${totalTime}s)`);
      }

    } catch (e: any) {
      console.error('Auth error:', e);
      setStatus('fail');
      setStatusText('Error: ' + e.message);
    }
  }

  function reset() {
    setStatus('idle');
    setStep(0);
    setStatusText('Tap Start to authenticate');
  }

  const badgeStyle =
    status === 'success' ? styles.badgeGreen :
    status === 'fail' ? styles.badgeRed :
    styles.badgeGray;

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="front"
        pointerEvents="none"
      />
      <View style={styles.overlay} pointerEvents="box-none">
        {(status === 'step1' || status === 'step2') && (
          <View style={styles.stepsBox}>
            <Text style={styles.stepsTitle}>Liveness Check</Text>
            <View style={styles.stepsRow}>
              <View style={[styles.stepDot, step >= 1 && styles.stepDotActive]} />
              <View style={[styles.stepDot, step >= 2 && styles.stepDotActive]} />
            </View>
            <Text style={styles.stepsHint}>
              {status === 'step1' ? 'Keep eyes open' : 'Now blink!'}
            </Text>
          </View>
        )}
        <View style={[styles.badge, badgeStyle]}>
          {(status === 'step1' || status === 'step2' || status === 'matching') && (
            <ActivityIndicator size="small" color="white" />
          )}
          <Text style={styles.badgeText}>{statusText}</Text>
        </View>
        {status === 'idle' && (
          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startButtonText}>Start Authentication</Text>
          </TouchableOpacity>
        )}
        {(status === 'fail' || status === 'success') && (
          <TouchableOpacity style={styles.retryButton} onPress={reset}>
            <Text style={styles.retryText}>
              {status === 'success' ? 'Done' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => { reset(); onDone(); }}
        >
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  overlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    padding: 24, gap: 12,
    alignItems: 'center', paddingBottom: 48,
  },
  stepsBox: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 16, padding: 16,
    alignItems: 'center', width: '100%', gap: 8,
  },
  stepsTitle: { color: 'white', fontSize: 16, fontWeight: '600' },
  stepsRow: { flexDirection: 'row', gap: 8 },
  stepDot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  stepDotActive: { backgroundColor: '#4ade80' },
  stepsHint: { color: '#ccc', fontSize: 14 },
  badge: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingHorizontal: 20,
    paddingVertical: 10, borderRadius: 20,
  },
  badgeGreen: { backgroundColor: 'rgba(34,197,94,0.9)' },
  badgeRed: { backgroundColor: 'rgba(239,68,68,0.9)' },
  badgeGray: { backgroundColor: 'rgba(0,0,0,0.6)' },
  badgeText: { color: 'white', fontSize: 15, fontWeight: '600' },
  startButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 40, paddingVertical: 14,
    borderRadius: 30, width: '100%', alignItems: 'center',
  },
  startButtonText: { color: 'white', fontSize: 16, fontWeight: '600' },
  retryButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 30, paddingVertical: 12, borderRadius: 20,
  },
  retryText: { color: 'white', fontSize: 15 },
  backButton: { paddingVertical: 8 },
  backText: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
});