import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native';
import { CameraView } from 'expo-camera';
import { detectFace, cosineSimilarity,extractEmbedding } from '../ml/FaceDetector';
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

  async function captureAndDetect() {
    const photo = await cameraRef.current!.takePictureAsync({
      quality: 0.1,
      base64: true,
      skipProcessing: true,
    });
    if (!photo?.base64) throw new Error('No photo captured');
    const imageBuffer = tf.util.encodeString(photo.base64, 'base64');
    const imageTensor = decodeJpeg(imageBuffer, 3) as tf.Tensor3D;
    const resized = tf.image.resizeBilinear(imageTensor, [128, 128]) as tf.Tensor3D;
    imageTensor.dispose();
    const faces = await detectFace(resized);
    resized.dispose();
    return faces;
  }

  function getFaceEmbedding(face: any): number[] {
    return extractEmbedding(face);;
  }

  function getEyeDist(face: any): number {
    const landmarks = face.landmarks as number[][];
    if (!landmarks || landmarks.length < 2) return 0;
    const l = landmarks[0];
    const r = landmarks[1];
    return Math.sqrt(Math.pow(l[0] - r[0], 2) + Math.pow(l[1] - r[1], 2));
  }

  async function handleStart() {
    startTimeRef.current = Date.now();
    try {
      setStatus('step1');
      setStatusText('Step 1: Keep your eyes OPEN...');
      setStep(1);

      await new Promise(r => setTimeout(r, 800));
      const faces1 = await captureAndDetect();

      if (faces1.length === 0) {
        setStatus('fail');
        setStatusText('No face detected. Try again.');
        return;
      }

      const eyeDist1 = getEyeDist(faces1[0]);

      setStatus('step2');
      setStatusText('Step 2: Now BLINK your eyes!');
      setStep(2);

      await new Promise(r => setTimeout(r, 800));
      const faces2 = await captureAndDetect();

      if (faces2.length === 0) {
        setStatus('fail');
        setStatusText('No face detected. Try again.');
        return;
      }

      const eyeDist2 = getEyeDist(faces2[0]);
      console.log('Eye dist open:', eyeDist1, 'blink:', eyeDist2);

      const livenessPass = Math.abs(eyeDist1 - eyeDist2) > 2;

      if (!livenessPass) {
        setStatus('fail');
        setStatusText('Liveness failed. Please blink clearly.');
        return;
      }

      setStatus('matching');
      setStatusText('Liveness confirmed! Matching face...');


// Capture 3 times and take best score
const matchEmbeddings: number[][] = [];
for (let i = 0; i < 3; i++) {
  const mFaces = await captureAndDetect();
  if (mFaces.length > 0) {
    matchEmbeddings.push(extractEmbedding(mFaces[0]));
  }
}

if (matchEmbeddings.length === 0) {
  setStatus('fail');
  setStatusText('No face detected');
  return;
}

const employees = await getAllEmployees();
if (employees.length === 0) {
  setStatus('fail');
  setStatusText('No employees enrolled yet.');
  return;
}

let bestMatch = { name: '', id: '', score: 0 };

for (const emp of employees) {
  const stored: number[] = JSON.parse(emp.embedding);
  // Take best score across all capture attempts
  for (const emb of matchEmbeddings) {
    const score = cosineSimilarity(emb, stored);
    console.log(`Score for ${emp.name}:`, score.toFixed(3));
    if (score > bestMatch.score) {
      bestMatch = { name: emp.name, id: emp.employee_id, score };
    }
  }
}

const totalTime = ((Date.now() - startTimeRef.current) / 1000).toFixed(2);

if (bestMatch.score >= 0.75) {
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
        facing={"front"}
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
    padding: 24,
    gap: 12,
    alignItems: 'center',
    paddingBottom: 48,
  },
  stepsBox: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    gap: 8,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  badgeGreen: { backgroundColor: 'rgba(34,197,94,0.9)' },
  badgeRed: { backgroundColor: 'rgba(239,68,68,0.9)' },
  badgeGray: { backgroundColor: 'rgba(0,0,0,0.6)' },
  badgeText: { color: 'white', fontSize: 15, fontWeight: '600' },
  startButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 30,
    width: '100%',
    alignItems: 'center',
  },
  startButtonText: { color: 'white', fontSize: 16, fontWeight: '600' },
  retryButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 20,
  },
  retryText: { color: 'white', fontSize: 15 },
  backButton: { paddingVertical: 8 },
  backText: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
});