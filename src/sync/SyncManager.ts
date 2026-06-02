import NetInfo from '@react-native-community/netinfo';
import { getPendingAttendance, markSynced, purgesynced } from '../database/Database';

const SERVER_URL = 'https://webhook.site/1438c547-bb5e-4d10-bd53-9746149d4698';
export async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return !!(state.isConnected && state.isInternetReachable);
}

export async function syncAttendance(): Promise<{
  synced: number;
  failed: number;
  message: string;
}> {
  try {
    const online = await isOnline();
    if (!online) {
      return { synced: 0, failed: 0, message: 'No internet connection' };
    }

    const pending = await getPendingAttendance();
    if (pending.length === 0) {
      return { synced: 0, failed: 0, message: 'No pending records' };
    }

    console.log(`Syncing ${pending.length} records...`);

    const response = await fetch(SERVER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        records: pending.map(r => ({
          employee_id: r.employee_id,
          timestamp: r.timestamp,
          local_id: r.id,
        })),
      }),
    });

    if (response.ok) {
      const syncedIds = pending.map(r => r.id);
      await markSynced(syncedIds);
      await purgeOldRecords();
      return {
        synced: pending.length,
        failed: 0,
        message: `Synced ${pending.length} records successfully`,
      };
    } else {
      return {
        synced: 0,
        failed: pending.length,
        message: `Server error: ${response.status}`,
      };
    }
  } catch (e: any) {
    console.error('Sync error:', e);
    return { synced: 0, failed: 0, message: `Sync failed: ${e.message}` };
  }
}
async function purgeOldRecords(): Promise<void> {
  await purgesynced();
}
