import React, { useCallback, useMemo, useState } from 'react';
import { PlayCircle, Settings2, Send, Undo2, Save, Sparkles, Info, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosClient from '../../../api/axiosClient';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Spinner from '../../../components/ui/Spinner';
import { useNotify } from '../../../hooks/useNotify';
import '../../../styles/admin/email/scheduler-test.css';

type ModeOption = 'daily' | 'weekly' | 'monthly' | 'all';
type MilestonePreset = 'none' | '180' | '90' | '30' | '7' | '0';

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

type ConfigValue = string | number | boolean | null;

type ConfigMap = Record<string, ConfigValue>;

type MilestoneSample = {
  device_id?: string;
  name?: string;
  customer_name?: string;
  end_date?: string;
  days_left?: number;
};

type MilestoneBucket = {
  count: number;
  exact_count?: number;
  samples: MilestoneSample[];
};

type MilestonePreview = {
  generated_at: string;
  timezone: string;
  lookahead_days: number;
  total_items?: number;
  milestones: Record<'180' | '90' | '30' | '7' | '0', MilestoneBucket>;
};

const CONFIG_KEYS = [
  'EXPIRY_EMAIL_ENABLED',
  'EXPIRY_EMAIL_TIMEZONE',
  'EXPIRY_EMAIL_DAILY_HOUR',
  'EXPIRY_EMAIL_WEEKLY_DAY',
  'EXPIRY_EMAIL_WEEKLY_HOUR',
  'EXPIRY_EMAIL_MONTHLY_DAY',
  'EXPIRY_EMAIL_MONTHLY_HOUR',
  'EXPIRY_EMAIL_LOOKAHEAD_DAYS',
  'EXPIRY_EMAIL_RETRY_DELAY_MINUTES',
  'EXPIRY_EMAIL_DEBOUNCE_SECONDS',
  'EXPIRY_EMAIL_IMMEDIATE_MILESTONES',
] as const;

const DEFAULT_SCHEDULE_PATCH: ConfigMap = {
  EXPIRY_EMAIL_ENABLED: false,
  EXPIRY_EMAIL_DAILY_HOUR: 8,
  EXPIRY_EMAIL_WEEKLY_DAY: 0,
  EXPIRY_EMAIL_WEEKLY_HOUR: 8,
  EXPIRY_EMAIL_MONTHLY_DAY: 1,
  EXPIRY_EMAIL_MONTHLY_HOUR: 8,
  EXPIRY_EMAIL_LOOKAHEAD_DAYS: 180,
  EXPIRY_EMAIL_RETRY_DELAY_MINUTES: 60,
  EXPIRY_EMAIL_DEBOUNCE_SECONDS: 3600,
};

const MILESTONE_KEYS: Array<'180' | '90' | '30' | '7' | '0'> = ['180', '90', '30', '7', '0'];

const MILESTONE_LOOKAHEAD: Record<Exclude<MilestonePreset, 'none'>, number> = {
  '180': 180,
  '90': 90,
  '30': 30,
  '7': 7,
  '0': 0,
};

const weekdayMap: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

function toInt(value: ConfigValue, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function getNowInTimezone(timezone: string): { hour: number; dayOfMonth: number; weekdayPython: number; iso: string } {
  const now = new Date();

  const hourText = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    hour12: false,
  }).format(now);

  const dayText = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    day: '2-digit',
  }).format(now);

  const weekdayText = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
  }).format(now);

  return {
    hour: Number(hourText),
    dayOfMonth: Number(dayText),
    weekdayPython: weekdayMap[weekdayText] ?? 0,
    iso: now.toISOString(),
  };
}

const SchedulerTest: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();

  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [running, setRunning] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [defaulting, setDefaulting] = useState(false);
  const [loadingMilestones, setLoadingMilestones] = useState(false);
  const [mode, setMode] = useState<ModeOption>('all');
  const [milestonePreset, setMilestonePreset] = useState<MilestonePreset>('none');
  const [setDebounceZero, setSetDebounceZero] = useState(true);
  const [enableSchedulerAfterApply, setEnableSchedulerAfterApply] = useState(false);
  const [alignToCurrentHour, setAlignToCurrentHour] = useState(false);
  const [backupConfigs, setBackupConfigs] = useState<ConfigMap | null>(null);
  const [milestonePreview, setMilestonePreview] = useState<MilestonePreview | null>(null);
  const [configs, setConfigs] = useState<ConfigMap>({
    EXPIRY_EMAIL_ENABLED: false,
    EXPIRY_EMAIL_TIMEZONE: 'Asia/Bangkok',
    EXPIRY_EMAIL_DAILY_HOUR: 8,
    EXPIRY_EMAIL_WEEKLY_DAY: 0,
    EXPIRY_EMAIL_WEEKLY_HOUR: 8,
    EXPIRY_EMAIL_MONTHLY_DAY: 1,
    EXPIRY_EMAIL_MONTHLY_HOUR: 8,
    EXPIRY_EMAIL_LOOKAHEAD_DAYS: 180,
    EXPIRY_EMAIL_RETRY_DELAY_MINUTES: 60,
    EXPIRY_EMAIL_DEBOUNCE_SECONDS: 3600,
    EXPIRY_EMAIL_IMMEDIATE_MILESTONES: true,
  });

  const timezone = String(configs.EXPIRY_EMAIL_TIMEZONE || 'Asia/Bangkok');

  const fetchMilestones = useCallback(async (): Promise<void> => {
    try {
      setLoadingMilestones(true);
      const response = (await axiosClient.get<ApiResponse<MilestonePreview>>('/admin/expiry-email/milestones-preview?limit=4')) as unknown as ApiResponse<MilestonePreview>;
      if (response.success && response.data) {
        setMilestonePreview(response.data);
      }
    } catch {
      setMilestonePreview(null);
    } finally {
      setLoadingMilestones(false);
    }
  }, []);

  const fetchConfigs = useCallback(async (): Promise<void> => {
    try {
      setLoading(true);
      const response = (await axiosClient.post<ApiResponse<ConfigMap>>('/admin/configs/bulk', CONFIG_KEYS)) as unknown as ApiResponse<ConfigMap>;
      if (response.success && response.data) {
        setConfigs((prev) => {
          const merged = { ...prev, ...response.data };
          // Capture only the initial snapshot so restore has a stable baseline.
          setBackupConfigs((current) => current ?? merged);
          return merged;
        });
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? String((error.response?.data as { detail?: string })?.detail || '')
        : '';
      notify('error', t('common.error', 'Error'), message || t('common.toast.fetch_error', 'Could not load data'));
    } finally {
      setLoading(false);
    }
  }, [notify, t]);

  const isMounted = React.useRef(false);

  React.useEffect(() => {
    if (isMounted.current) return;
    isMounted.current = true;

    void (async () => {
      await fetchConfigs();
      await fetchMilestones();
    })();
  }, [fetchConfigs, fetchMilestones]);

  const computedPatch = useMemo(() => {
    const now = getNowInTimezone(timezone);
    const targetHour = alignToCurrentHour ? now.hour : (now.hour + 1) % 24;
    const wrappedToNextDay = !alignToCurrentHour && targetHour < now.hour;
    const targetWeeklyDay = wrappedToNextDay ? (now.weekdayPython + 1) % 7 : now.weekdayPython;
    const targetMonthlyDay = wrappedToNextDay ? (now.dayOfMonth >= 31 ? 1 : now.dayOfMonth + 1) : now.dayOfMonth;

    const patch: ConfigMap = {
      EXPIRY_EMAIL_ENABLED: enableSchedulerAfterApply,
      EXPIRY_EMAIL_RETRY_DELAY_MINUTES: 1,
    };

    if (setDebounceZero) {
      patch.EXPIRY_EMAIL_DEBOUNCE_SECONDS = 0;
    }

    if (mode === 'daily' || mode === 'all') {
      patch.EXPIRY_EMAIL_DAILY_HOUR = targetHour;
    }
    if (mode === 'weekly' || mode === 'all') {
      patch.EXPIRY_EMAIL_WEEKLY_DAY = targetWeeklyDay;
      patch.EXPIRY_EMAIL_WEEKLY_HOUR = targetHour;
    }
    if (mode === 'monthly' || mode === 'all') {
      patch.EXPIRY_EMAIL_MONTHLY_DAY = targetMonthlyDay;
      patch.EXPIRY_EMAIL_MONTHLY_HOUR = targetHour;
    }

    if (milestonePreset !== 'none') {
      // Milestone preset narrows data scope for focused validation.
      patch.EXPIRY_EMAIL_LOOKAHEAD_DAYS = MILESTONE_LOOKAHEAD[milestonePreset];
      patch.EXPIRY_EMAIL_DAILY_HOUR = targetHour;
    }

    return {
      now,
      targetHour,
      targetWeeklyDay,
      targetMonthlyDay,
      patch,
    };
  }, [alignToCurrentHour, enableSchedulerAfterApply, milestonePreset, mode, setDebounceZero, timezone]);

  const runWindow = useMemo<'all' | 'daily' | 'weekly' | 'monthly'>(() => {
    if (mode === 'daily') {
      return 'daily';
    }
    if (mode === 'weekly') {
      return 'weekly';
    }
    if (mode === 'monthly') {
      return 'monthly';
    }
    return 'all';
  }, [mode]);

  const saveSnapshot = useCallback(() => {
    setBackupConfigs({ ...configs });
    notify('success', t('common.success', 'Success'), t('admin.email.test.snapshot_saved', 'Current configuration snapshot saved for later restoration'));
  }, [configs, notify, t]);

  const applyPatch = useCallback(async (): Promise<void> => {
    try {
      setApplying(true);
      const response = (await axiosClient.put<ApiResponse<ConfigMap>>('/admin/configs/bulk', computedPatch.patch)) as unknown as ApiResponse<ConfigMap>;
      if (response.success) {
        notify('success', t('common.success', 'Success'), t('admin.email.test.apply_success', 'Test configuration updated for current hour'));
        await fetchConfigs();
        await fetchMilestones();
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? String((error.response?.data as { detail?: string })?.detail || '')
        : '';
      notify('error', t('common.error', 'Error'), message || t('common.toast.save_error', 'Could not save configuration'));
    } finally {
      setApplying(false);
    }
  }, [computedPatch.patch, fetchConfigs, fetchMilestones, notify, t]);

  const applyAndRunNow = useCallback(async (): Promise<void> => {
    try {
      setRunning(true);
      await applyPatch();
      const runResponse = (await axiosClient.post<ApiResponse<Record<string, ConfigValue>>>(`/admin/expiry-email/run?force=true&window=${runWindow}`)) as unknown as ApiResponse<Record<string, ConfigValue>>;
      if (runResponse.success) {
        notify('success', t('common.success', 'Success'), t('admin.email.test.run_success', 'Scheduler test run initiated immediately'));
        await fetchMilestones();
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? String((error.response?.data as { detail?: string })?.detail || '')
        : '';
      notify('error', t('common.error', 'Error'), message || t('admin.email.test.run_error', 'Failed to run auto test'));
    } finally {
      setRunning(false);
    }
  }, [applyPatch, fetchMilestones, notify, runWindow, t]);

  const restoreSnapshot = useCallback(async (): Promise<void> => {
    if (!backupConfigs) {
      notify('info', t('common.info', 'Information'), t('admin.email.test.no_snapshot', 'No snapshot to restore'));
      return;
    }
    try {
      setRestoring(true);
      const response = (await axiosClient.put<ApiResponse<ConfigMap>>('/admin/configs/bulk', backupConfigs)) as unknown as ApiResponse<ConfigMap>;
      if (response.success) {
        notify('success', t('common.success', 'Success'), t('admin.email.test.restore_success', 'Original configuration restored'));
        await fetchConfigs();
        await fetchMilestones();
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? String((error.response?.data as { detail?: string })?.detail || '')
        : '';
      notify('error', t('common.error', 'Error'), message || t('admin.email.test.restore_error', 'Failed to restore configuration'));
    } finally {
      setRestoring(false);
    }
  }, [backupConfigs, fetchConfigs, fetchMilestones, notify, t]);

  const restoreDefaultSchedule = useCallback(async (): Promise<void> => {
    try {
      setDefaulting(true);
      const response = (await axiosClient.put<ApiResponse<ConfigMap>>('/admin/configs/bulk', DEFAULT_SCHEDULE_PATCH)) as unknown as ApiResponse<ConfigMap>;
      if (response.success) {
        notify('success', t('common.success', 'Success'), t('admin.email.test.default_restore_success', 'Default schedule restored: Monday 08:00 and day 1 08:00'));
        await fetchConfigs();
        await fetchMilestones();
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? String((error.response?.data as { detail?: string })?.detail || '')
        : '';
      notify('error', t('common.error', 'Error'), message || t('admin.email.test.default_restore_error', 'Could not restore default schedule'));
    } finally {
      setDefaulting(false);
    }
  }, [fetchConfigs, fetchMilestones, notify, t]);

  if (loading) {
    return (
      <div className="scheduler-test-loading">
        <Spinner size={38} label={t('common.loading', 'Loading...')} />
      </div>
    );
  }

  return (
    <div className="scheduler-test-page">
      <div className="scheduler-test-header">
        <h2>
          <Sparkles size={22} />
          {t('admin.email.test.title', 'Real-time Auto-send Test')}
        </h2>
        <p>
          {t('admin.email.test.subtitle', 'Select test milestones; the system automatically sets the schedule based on current time for real validation.')}
        </p>
        <div className="scheduler-test-banner">
          <Info size={16} />
          <span>{t('admin.email.test.banner', 'Weekly/Monthly when forced will correctly isolate based on the chosen mode and always aggregate 180 -> 0 range.')}</span>
        </div>
      </div>

      <Card className="scheduler-test-card" title={t('admin.email.test.control', 'Test Control Panel') }>
        <div className="scheduler-test-grid">
          <label>
            {t('admin.email.test.mode', 'Test Milestone')}
            <select value={mode} onChange={(e) => setMode(e.target.value as ModeOption)}>
              <option value="all">{t('admin.email.test.mode_all', 'All: Daily + Weekly + Monthly')}</option>
              <option value="daily">{t('admin.email.test.mode_daily', 'Daily milestones (180/90/30/7/0)')}</option>
              <option value="weekly">{t('admin.email.test.mode_weekly', 'Weekly summary')}</option>
              <option value="monthly">{t('admin.email.test.mode_monthly', 'Monthly summary')}</option>
            </select>
          </label>

          <label>
            {t('admin.email.test.timezone', 'Current Timezone')}
            <input value={timezone} readOnly />
          </label>

          <label>
            {t('admin.email.test.milestone_preset', 'Advanced Milestone Preset')}
            <select value={milestonePreset} onChange={(e) => setMilestonePreset(e.target.value as MilestonePreset)}>
              <option value="none">{t('admin.email.test.milestone_none', 'No preset')}</option>
              <option value="180">{t('admin.email.test.milestone_180', '180-day milestone')}</option>
              <option value="90">{t('admin.email.test.milestone_90', '90-day milestone')}</option>
              <option value="30">{t('admin.email.test.milestone_30', '30-day milestone')}</option>
              <option value="7">{t('admin.email.test.milestone_7', '7-day milestone')}</option>
              <option value="0">{t('admin.email.test.milestone_0', '0-day milestone')}</option>
            </select>
          </label>

          <label className="scheduler-test-checkbox">
            <input type="checkbox" checked={setDebounceZero} onChange={(e) => setSetDebounceZero(e.target.checked)} />
            <span>{t('admin.email.test.debounce', 'Set debounce = 0 for test (recommended)')}</span>
          </label>

          <label className="scheduler-test-checkbox">
            <input
              type="checkbox"
              checked={enableSchedulerAfterApply}
              onChange={(e) => setEnableSchedulerAfterApply(e.target.checked)}
            />
            <span>{t('admin.email.test.enable_scheduler', 'Enable scheduler immediately after apply')}</span>
          </label>

          <label className="scheduler-test-checkbox">
            <input
              type="checkbox"
              checked={alignToCurrentHour}
              onChange={(e) => setAlignToCurrentHour(e.target.checked)}
            />
            <span>{t('admin.email.test.align_now', 'Align with current hour (may send immediately if scheduler is ON)')}</span>
          </label>
        </div>

        <div className="scheduler-test-now">
          <strong>{t('admin.email.test.now', 'Current Time')}:</strong>
          <span>{computedPatch.now.iso}</span>
          <span>
            {t('admin.email.test.derived', 'Derived')}: hour={computedPatch.now.hour}, weekday(py)={computedPatch.now.weekdayPython}, day={computedPatch.now.dayOfMonth}
          </span>
          <span>
            {t('admin.email.test.target', 'Target')}: hour={computedPatch.targetHour}, weekly_day(py)={computedPatch.targetWeeklyDay}, monthly_day={computedPatch.targetMonthlyDay}
          </span>
        </div>

        <div className="scheduler-test-patch-grid">
          {Object.entries(computedPatch.patch).map(([key, value]) => (
            <div className="scheduler-test-patch-item" key={key}>
              <span>{key}</span>
              <strong>{String(value)}</strong>
            </div>
          ))}
        </div>

        <div className="scheduler-test-actions">
          <Button variant="outline" icon={<Save size={16} />} onClick={saveSnapshot} disabled={applying || running || restoring || defaulting}>
            {t('admin.email.test.save_snapshot', 'Save Current Snapshot')}
          </Button>
          <Button variant="outline" icon={<Undo2 size={16} />} onClick={restoreSnapshot} loading={restoring} disabled={applying || running || defaulting}>
            {t('admin.email.test.restore', 'Restore Snapshot')}
          </Button>
          <Button variant="outline" icon={<RotateCcw size={16} />} onClick={restoreDefaultSchedule} loading={defaulting} disabled={applying || running || restoring}>
            {t('admin.email.test.restore_default', 'Restore Default Schedule (Mon 08:00 / Day 1 08:00)')}
          </Button>
          <Button variant="primary" icon={<Settings2 size={16} />} onClick={applyPatch} loading={applying} disabled={running || defaulting}>
            {t('admin.email.test.apply', 'Apply Test Config')}
          </Button>
          <Button variant="primary" icon={<PlayCircle size={16} />} onClick={applyAndRunNow} loading={running} disabled={applying || defaulting}>
            {t('admin.email.test.apply_and_run', 'Apply + Run Once Immediately')}
          </Button>
        </div>
      </Card>

      <Card className="scheduler-test-card" title={t('admin.email.test.milestone_preview', 'Milestone Devices Preview (180/90/30/7/0)')}>
        <div className="scheduler-test-milestone-grid">
          {MILESTONE_KEYS.map((key) => {
            const bucket = milestonePreview?.milestones?.[key];
            return (
              <div className="scheduler-test-milestone-card" key={key}>
                <div className="scheduler-test-milestone-head">
                  <strong>{key} {t('common.days', 'days')}</strong>
                  <span>{bucket?.count ?? 0}</span>
                </div>
                <div className="scheduler-test-milestone-subhead">
                  {t('admin.email.test.exact_match', 'Exact milestone match')}: {bucket?.exact_count ?? 0}
                </div>
                <div className="scheduler-test-mini-table">
                  {(bucket?.samples || []).length === 0 && <em>{loadingMilestones ? t('common.loading', 'Loading...') : t('common.no_data', 'No data')}</em>}
                  {(bucket?.samples || []).map((sample, index) => (
                    <div key={`${key}-${index}`} className="scheduler-test-mini-row" title={`Customer: ${sample.customer_name || '-'} | End: ${sample.end_date || '-'}`}>
                      <span>{sample.name || '-'}</span>
                      <small>{sample.customer_name || '-'}</small>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="scheduler-test-hint">
          <Send size={16} />
          <span>{t('admin.email.test.milestone_hint', 'This table shows current SRL data so you know which milestones have devices for focused testing.')}</span>
        </div>
      </Card>

      <Card className="scheduler-test-card" title={t('admin.email.test.current', 'Current Config')}>
        <div className="scheduler-test-current-grid">
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_ENABLED</span><strong>{String(configs.EXPIRY_EMAIL_ENABLED)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_TIMEZONE</span><strong>{String(configs.EXPIRY_EMAIL_TIMEZONE)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_DAILY_HOUR</span><strong>{toInt(configs.EXPIRY_EMAIL_DAILY_HOUR, 8)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_WEEKLY_DAY</span><strong>{toInt(configs.EXPIRY_EMAIL_WEEKLY_DAY, 0)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_WEEKLY_HOUR</span><strong>{toInt(configs.EXPIRY_EMAIL_WEEKLY_HOUR, 8)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_MONTHLY_DAY</span><strong>{toInt(configs.EXPIRY_EMAIL_MONTHLY_DAY, 1)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_MONTHLY_HOUR</span><strong>{toInt(configs.EXPIRY_EMAIL_MONTHLY_HOUR, 8)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_LOOKAHEAD_DAYS</span><strong>{toInt(configs.EXPIRY_EMAIL_LOOKAHEAD_DAYS, 180)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_RETRY_DELAY_MINUTES</span><strong>{toInt(configs.EXPIRY_EMAIL_RETRY_DELAY_MINUTES, 60)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_DEBOUNCE_SECONDS</span><strong>{toInt(configs.EXPIRY_EMAIL_DEBOUNCE_SECONDS, 3600)}</strong></div>
          <div className="scheduler-test-current-item"><span>EXPIRY_EMAIL_IMMEDIATE_MILESTONES</span><strong>{String(configs.EXPIRY_EMAIL_IMMEDIATE_MILESTONES)}</strong></div>
        </div>
        {backupConfigs && (
          <div className="scheduler-test-backup-preview">
            <strong>{t('admin.email.test.backup', 'Restore Snapshot')}:</strong>
            <div className="scheduler-test-patch-grid">
              {Object.entries(backupConfigs).map(([key, value]) => (
                <div className="scheduler-test-patch-item" key={`backup-${key}`}>
                  <span>{key}</span>
                  <strong>{String(value)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default SchedulerTest;
