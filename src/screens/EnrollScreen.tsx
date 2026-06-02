import { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator
} from 'react-native';
import { CameraView } from 'expo-camera';
import { detectFace, cosineSimilarity ,extractEmbedding} from '../ml/FaceDetector';
import { enrollFace } from '../database/Database';
import * as tf from '@tensorflow/tfjs';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';

export default function EnrollScreen({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  function getFaceEmbedding(face: any): number[] {
   return extractEmbedding(face) ;
  }

  async function captureAndDetect() {
    const photo = await cameraRef.current!.takePictureAsync({
      quality: 0.1,
      base64: true,
      skipProcessing: true,
    });
    if (!photo?.base64) throw new Error('Failed to capture');
    const imageBuffer = tf.util.encodeString(photo.base64, 'base64');
    const imageTensor = decodeJpeg(imageBuffer, 3) as tf.Tensor3D;
    const resized = tf.image.resizeBilinear(imageTensor, [128, 128]) as tf.Tensor3D;
    imageTensor.dispose();
    const faces = await detectFace(resized);
    resized.dispose();
    return faces;
  }

  async function handleEnroll() {
    if (!name.trim() || !employeeId.trim()) {
      Alert.alert('Error', 'Please enter name and employee ID');
      return;
    }

    setLoading(true);
    setStatus('Capturing face...');

    try {
      const embeddings: number[][] = [];

      for (let i = 0; i < 7; i++) {
        setStatus(`Capturing photo ${i + 1} of 7...`);
        const faces = await captureAndDetect();

        if (faces.length === 0) {
          Alert.alert('No face detected', 'Make sure your face is clearly visible');
          setLoading(false);
          setStatus('');
          return;
        }

        const embedding = getFaceEmbedding(faces[0]);
        embeddings.push(embedding);
        await new Promise(r => setTimeout(r, 500));
      }

      const avgEmbedding = embeddings[0].map((_, i) =>
        embeddings.reduce((sum, e) => sum + e[i], 0) / embeddings.length
      );

      setStatus('Saving to database...');
      await enrollFace(name.trim(), employeeId.trim(), avgEmbedding);

      Alert.alert('Success!', `${name} enrolled successfully`, [
        { text: 'OK', onPress: onDone }
      ]);

    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', 'Enrollment failed: ' + e.message);
    } finally {
      setLoading(false);
      setStatus('');
    }
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="front" />

      <View style={styles.form}>
        <Text style={styles.title}>Enroll New Employee</Text>

        <TextInput
          style={styles.input}
          placeholder="Full Name"
          placeholderTextColor="#999"
          value={name}
          onChangeText={setName}
          editable={!loading}
        />

        <TextInput
          style={styles.input}
          placeholder="Employee ID"
          placeholderTextColor="#999"
          value={employeeId}
          onChangeText={setEmployeeId}
          editable={!loading}
          autoCapitalize="none"
        />

        {status ? (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color="#4F46E5" />
            <Text style={styles.statusText}>{status}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleEnroll}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'Enrolling...' : 'Enroll Face'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onDone}
          disabled={loading}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 0.5 },
  form: {
    flex: 0.5,
    padding: 20,
    gap: 12,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    color: '#111',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#4F46E5',
  },
  button: {
    backgroundColor: '#4F46E5',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    padding: 14,
    alignItems: 'center',
  },
  cancelText: {
    color: '#666',
    fontSize: 15,
  },
});