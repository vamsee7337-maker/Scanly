import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native';
import { syncAttendance, isOnline } from '../sync/SyncManager';
import { getAttendanceStats } from '../database/Database';

export default function SyncScreen({ onDone }: { onDone: () => void }) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [stats, setStats] = useState({ total: 0, pending: 0, synced: 0 });
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState('');
  const [resultType, setResultType] = useState<'success' | 'fail' | 'info'>('info');

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    const [networkState, attendanceStats] = await Promise.all([
      isOnline(),
      getAttendanceStats(),
    ]);
    setOnline(networkState);
    setStats(attendanceStats);
  }

  async function handleSync() {
    setSyncing(true);
    setSyncResult('');

    const result = await syncAttendance();

    setSyncResult(result.message);
    setResultType(
      result.synced > 0 ? 'success' :
      result.failed > 0 ? 'fail' : 'info'
    );
    setSyncing(false);
    await loadStats();
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sync & Purge</Text>

      {/* Network Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Network Status</Text>
        <View style={styles.statusRow}>
          <View style={[
            styles.dot,
            online === null ? styles.dotGray :
            online ? styles.dotGreen : styles.dotRed
          ]} />
          <Text style={styles.statusText}>
            {online === null ? 'Checking...' :
             online ? 'Connected' : 'Offline'}
          </Text>
        </View>
      </View>

      {/* Attendance Stats */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Attendance Records</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: '#F59E0B' }]}>
              {stats.pending}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: '#10B981' }]}>
              {stats.synced}
            </Text>
            <Text style={styles.statLabel}>Synced</Text>
          </View>
        </View>
      </View>

      {/* Sync Result */}
      {syncResult ? (
        <View style={[
          styles.resultBox,
          resultType === 'success' ? styles.resultGreen :
          resultType === 'fail' ? styles.resultRed :
          styles.resultGray
        ]}>
          <Text style={styles.resultText}>{syncResult}</Text>
        </View>
      ) : null}

      {/* Sync Button */}
      <TouchableOpacity
        style={[styles.syncButton, syncing && styles.buttonDisabled]}
        onPress={handleSync}
        disabled={syncing}
      >
        {syncing ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.syncButtonText}>
            {online ? 'Sync Now' : 'Retry Connection'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={loadStats}
      >
        <Text style={styles.refreshText}>Refresh Stats</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.backButton} onPress={onDone}>
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 24,
    paddingTop: 60,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111',
    marginBottom: 8,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotGreen: { backgroundColor: '#10B981' },
  dotRed: { backgroundColor: '#EF4444' },
  dotGray: { backgroundColor: '#9CA3AF' },
  statusText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: '700',
    color: '#111',
  },
  statLabel: {
    fontSize: 13,
    color: '#666',
  },
  resultBox: {
    padding: 14,
    borderRadius: 10,
  },
  resultGreen: { backgroundColor: '#D1FAE5' },
  resultRed: { backgroundColor: '#FEE2E2' },
  resultGray: { backgroundColor: '#F3F4F6' },
  resultText: {
    fontSize: 14,
    color: '#111',
    textAlign: 'center',
  },
  syncButton: {
    backgroundColor: '#4F46E5',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  syncButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  refreshButton: {
    padding: 12,
    alignItems: 'center',
  },
  refreshText: {
    color: '#4F46E5',
    fontSize: 15,
  },
  backButton: {
    padding: 12,
    alignItems: 'center',
  },
  backText: {
    color: '#666',
    fontSize: 15,
  },
});