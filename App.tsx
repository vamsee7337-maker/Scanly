import { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View,
  ActivityIndicator, TouchableOpacity,
  StatusBar,Alert
} from 'react-native';
import { Camera } from 'expo-camera';
import { initTF, isModelLoaded } from './src/ml/FaceDetector';
import { initDatabase, getAttendanceStats } from './src/database/Database';
import EnrollScreen from './src/screens/EnrollScreen';
import AuthScreen from './src/screens/AuthScreen';
import SyncScreen from './src/screens/SyncScreen';

type Screen = 'home' | 'enroll' | 'auth' | 'sync';

export default function App() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [loadingText, setLoadingText] = useState('Initializing...');
  const [stats, setStats] = useState({ total: 0, pending: 0, synced: 0 });

  useEffect(() => {
    async function init() {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
      try {
        setLoadingText('Loading AI models...');
        await initTF();
        const modelActive = isModelLoaded();
console.log('MobileFaceNet active:', modelActive);
Alert.alert('Model Status', modelActive ? 'MobileFaceNet loaded!' : 'Using BlazeFace fallback');
        setLoadingText('Setting up database...');
        await initDatabase();
        const s = await getAttendanceStats();
        setStats(s);
        setReady(true);
      } catch (e) {
        console.error(e);
        setLoadingText('Failed to initialize');
      }
    }
    init();
  }, []);

  async function refreshStats() {
    const s = await getAttendanceStats();
    setStats(s);
  }

  if (hasPermission === null || !ready) {
    return (
      <View style={styles.center}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>{loadingText}</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.center}>
        <Text style={styles.msg}>Camera permission denied</Text>
      </View>
    );
  }

  if (screen === 'enroll') {
    return <EnrollScreen onDone={() => { refreshStats(); setScreen('home'); }} />;
  }

  if (screen === 'auth') {
    return <AuthScreen onDone={() => { refreshStats(); setScreen('home'); }} />;
  }

  if (screen === 'sync') {
    return <SyncScreen onDone={() => { refreshStats(); setScreen('home'); }} />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Text style={styles.title}>Scanly</Text>
        <Text style={styles.subtitle}>Offline Face Recognition System</Text>

        <View style={styles.statsRow}>
          <View style={styles.statChip}>
            <Text style={styles.statChipNumber}>{stats.total}</Text>
            <Text style={styles.statChipLabel}>Total</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statChipNumber, { color: '#F59E0B' }]}>
              {stats.pending}
            </Text>
            <Text style={styles.statChipLabel}>Pending</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statChipNumber, { color: '#10B981' }]}>
              {stats.synced}
            </Text>
            <Text style={styles.statChipLabel}>Synced</Text>
          </View>
        </View>
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setScreen('enroll')}
        >
          <Text style={styles.primaryButtonText}>Enroll New Face</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => setScreen('auth')}
        >
          <Text style={styles.secondaryButtonText}>Authenticate</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.syncButton}
          onPress={() => setScreen('sync')}
        >
          <Text style={styles.syncButtonText}>
            Sync Attendance {stats.pending > 0 ? `(${stats.pending} pending)` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
  style={styles.secondaryButton}
  onPress={async () => {
    const { getAllEmployees } = await import('./src/database/Database');
    const emps = await getAllEmployees();
    Alert.alert('Enrolled', emps.map(e => `${e.name}: ${e.employee_id}`).join('\n'));
  }}
>
  <Text style={styles.secondaryButtonText}>Check DB</Text>
</TouchableOpacity>
      </View>

      <Text style={styles.footer}>
        Powered by MoblieFaceNet · Fully Offline
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 42,
    fontWeight: '700',
    color: '#4F46E5',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  statChip: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    minWidth: 80,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 2,
  },
  statChipNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111',
  },
  statChipLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  loadingText: {
    fontSize: 15,
    color: '#555',
  },
  msg: {
    fontSize: 16,
    color: '#333',
  },
  buttons: {
    padding: 24,
    paddingBottom: 16,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#4F46E5',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4F46E5',
  },
  secondaryButtonText: {
    color: '#4F46E5',
    fontSize: 16,
    fontWeight: '600',
  },
  syncButton: {
    backgroundColor: '#059669',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  syncButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
    paddingBottom: 32,
  },
});