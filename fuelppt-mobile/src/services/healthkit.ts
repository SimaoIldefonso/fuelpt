import { Platform } from 'react-native';
import { api } from './api';

let _lastSyncTime: Date | null = null;

const isIOS = Platform.OS === 'ios';

let AppleHealthKit: any = null;
let Permissions: any = null;

if (isIOS) {
  try {
    const mod = require('react-native-health');
    AppleHealthKit = mod.default ?? mod.AppleHealthKit;
    Permissions = mod.HealthKitPermissions ?? mod.Permissions;
  } catch {
    // react-native-health not available (simulator or Android)
  }
}

export async function requestHealthKitPermissions(): Promise<boolean> {
  if (!isIOS || !AppleHealthKit) return false;

  return new Promise((resolve) => {
    const permissions = {
      permissions: {
        read: [
          'ActiveEnergyBurned',
          'BasalEnergyBurned',
          'StepCount',
          'HeartRateVariabilitySDNN',
          'RestingHeartRate',
          'Workout',
          'BodyMass',
          'SleepAnalysis',
        ],
        write: [],
      },
    };

    AppleHealthKit.initHealthKit(permissions, (err: any) => {
      resolve(!err);
    });
  });
}

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

async function getActiveCalories(date: Date): Promise<number> {
  if (!AppleHealthKit) return 0;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getActiveEnergyBurned(
      { startDate: start.toISOString(), endDate: end.toISOString() },
      (err: any, results: any[]) => {
        if (err || !results) return resolve(0);
        const total = results.reduce((sum, r) => sum + (r.value ?? 0), 0);
        resolve(Math.round(total));
      },
    );
  });
}

async function getBasalCalories(date: Date): Promise<number> {
  if (!AppleHealthKit) return 0;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getBasalEnergyBurned(
      { startDate: start.toISOString(), endDate: end.toISOString() },
      (err: any, results: any[]) => {
        if (err || !results) return resolve(0);
        const total = results.reduce((sum, r) => sum + (r.value ?? 0), 0);
        resolve(Math.round(total));
      },
    );
  });
}

async function getSteps(date: Date): Promise<number> {
  if (!AppleHealthKit) return 0;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getStepCount(
      { startDate: start.toISOString(), endDate: end.toISOString() },
      (err: any, result: any) => {
        if (err || !result) return resolve(0);
        resolve(Math.round(result.value ?? 0));
      },
    );
  });
}

async function getHRV(date: Date): Promise<number | null> {
  if (!AppleHealthKit) return null;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getHeartRateVariabilitySamples(
      { startDate: start.toISOString(), endDate: end.toISOString() },
      (err: any, results: any[]) => {
        if (err || !results?.length) return resolve(null);
        const avg = results.reduce((sum, r) => sum + (r.value ?? 0), 0) / results.length;
        resolve(Math.round(avg * 10) / 10);
      },
    );
  });
}

async function getRestingHR(date: Date): Promise<number | null> {
  if (!AppleHealthKit) return null;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getRestingHeartRateSamples(
      { startDate: start.toISOString(), endDate: end.toISOString() },
      (err: any, results: any[]) => {
        if (err || !results?.length) return resolve(null);
        const latest = results[results.length - 1];
        resolve(Math.round(latest?.value ?? 0));
      },
    );
  });
}

async function getWorkouts(date: Date): Promise<any[]> {
  if (!AppleHealthKit) return [];
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return new Promise((resolve) => {
    AppleHealthKit.getSamples(
      {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        type: 'Workout',
      },
      (err: any, results: any[]) => {
        if (err || !results) return resolve([]);
        resolve(
          results.map((w) => ({
            type: w.activityName ?? w.workoutActivityType ?? 'other',
            duration_min: Math.round((w.duration ?? 0) / 60),
            calories: Math.round(w.totalEnergyBurned ?? 0),
            started_at: w.startDate,
          })),
        );
      },
    );
  });
}

export async function syncHealthKitData(date: Date = new Date()): Promise<void> {
  if (!isIOS) return;

  const [activeCalories, basalCalories, steps, hrv, restingHR, workouts] = await Promise.all([
    getActiveCalories(date),
    getBasalCalories(date),
    getSteps(date),
    getHRV(date),
    getRestingHR(date),
    getWorkouts(date),
  ]);

  await api.post('/api/v1/healthkit/sync', {
    log_date: toDateString(date),
    active_calories: activeCalories,
    basal_calories: basalCalories,
    steps,
    hrv_ms: hrv,
    resting_hr: restingHR,
    workouts,
  });

  _lastSyncTime = new Date();
}

export function shouldSync(intervalMinutes = 10): boolean {
  if (!_lastSyncTime) return true;
  return (Date.now() - _lastSyncTime.getTime()) / 60_000 >= intervalMinutes;
}
