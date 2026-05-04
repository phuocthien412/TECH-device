import { isAxiosError } from 'axios';
import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Wrench, Shield, AlertTriangle, Plus, Trash2, RefreshCw, Activity, Lock, Globe, Server, Wifi, WifiOff } from 'lucide-react';
import { maintenanceApi } from '../../api/maintenanceApi';
import type { MaintenanceConfig, MaintenanceLogEntry, TrustedIP } from '../../api/maintenanceApi';
import { notificationService } from '../../services/notificationService';
import Button from '../../components/ui/Button';
import Switch from '../../components/ui/Switch';
import Spinner from '../../components/ui/Spinner';
import Tag from '../../components/ui/Tag';
import '../../styles/admin/maintenance/admin-maintenance.css';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import AppPagination from '../../components/common/AppPagination';
import { formatToVietnamTime, formatDateOnly } from '../../utils/timeZoneUtils';
import { useAsyncInit } from '../../hooks/useAsyncInit';
import { useStream } from '../../hooks/useStream';
import Skeleton from '../../components/ui/Skeleton';

const MaintenancePage: React.FC = () => {
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();

    // Selectors

    const [config, setConfig] = useState<MaintenanceConfig | null>(null);
    const [configLoading, setConfigLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [newIp, setNewIp] = useState('');
    const [newIpLabel, setNewIpLabel] = useState('');
    const [addingIp, setAddingIp] = useState(false);

    const [logs, setLogs] = useState<MaintenanceLogEntry[]>([]);
    const [logsLoading, setLogsLoading] = useState(true);
    const [logsPage, setLogsPage] = useState(1);
    const [logsTotal, setLogsTotal] = useState(0);
    const [logActionFilter, setLogActionFilter] = useState('ALL');
    const [lastSync, setLastSync] = useState<Date | null>(null);
    const [syncPulse, setSyncPulse] = useState(false); // flashes on each new data arrival
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL || '';
    const [logsLimit, setLogsLimit] = useState(50);

    // Guards against race conditions
    const logsInFlightRef = React.useRef(false);
    const latestLogIdRef = React.useRef<string | null>(null);

    const loadConfig = useCallback(async () => {
        try {
            setConfigLoading(true);
            const data = await maintenanceApi.getConfig();
            setConfig(data);
        } catch (error) {
            console.error('Failed to load maintenance config', error);
            notificationService.alert(t('common.error'), 'Không thể tải cấu hình bảo trì', 'error');
        } finally {
            setConfigLoading(false);
        }
    }, [t]);

    const loadLogs = useCallback(async (showLoadingSlot = true) => {
        // If a request is already running, skip this tick to prevent request pile-up
        // and avoid out-of-order responses overwriting newer data (race condition).
        if (logsInFlightRef.current) return;
        logsInFlightRef.current = true;

        try {
            if (showLoadingSlot) setLogsLoading(true);
            const data = await maintenanceApi.getLogs(logsPage, logsLimit, logActionFilter);
            setLogs(data.logs);
            setLogsTotal(data.total);
            setLastSync(new Date());

            // Flash pulse only when a genuinely new log entry appears
            const newestId = data.logs[0]?._id ?? null;
            if (newestId && newestId !== latestLogIdRef.current) {
                latestLogIdRef.current = newestId;
                setSyncPulse(true);
                setTimeout(() => setSyncPulse(false), 600);
            }
        } catch (error) {
            console.error('Failed to load maintenance logs', error);
        } finally {
            logsInFlightRef.current = false;
            if (showLoadingSlot) setLogsLoading(false);
        }
    }, [logsPage, logActionFilter]);

    useAsyncInit(async () => {
        await loadConfig();
        await loadLogs();
    });

    const streamParams = useMemo(() => {
        const params = new URLSearchParams({
            page: String(logsPage),
            limit: String(logsLimit),
        });
        if (logActionFilter && logActionFilter !== 'ALL') {
            params.set('action', logActionFilter);
        }
        return params.toString();
    }, [logsPage, logsLimit, logActionFilter]);

    useStream(`${FILE_BASE_URL}/api/v1/admin/maintenance/logs/stream?${streamParams}`, {
        logs: (event: MessageEvent<string>) => {
            if (!event.data) return;
            try {
                const payload = JSON.parse(event.data) as { logs: MaintenanceLogEntry[]; total: number };
                setLogs(payload.logs || []);
                setLogsTotal(payload.total || 0);
                setLastSync(new Date());

                const newestId = payload.logs?.[0]?._id ?? null;
                if (newestId && newestId !== latestLogIdRef.current) {
                    latestLogIdRef.current = newestId;
                    setSyncPulse(true);
                    setTimeout(() => setSyncPulse(false), 600);
                }
            } catch (error) {
                console.warn('Invalid maintenance stream payload', error);
            }
        }
    }, { withCredentials: true });

    const handleToggleLockdown = async (currentState: boolean) => {
        const title = currentState
            ? t('admin.maintenance.turn_off_lockdown', 'Tắt chế độ bảo trì?')
            : t('admin.maintenance.turn_on_lockdown', 'Bật chế độ bảo trì?');

        const content = currentState
            ? t('admin.maintenance.turn_off_confirm', 'Hệ thống sẽ hoạt động bình thường trở lại.')
            : t('admin.maintenance.turn_on_confirm', 'CẢNH BÁO: Tất cả người dùng vãng lai sẽ bị chặn truy cập. Chỉ người dùng có quyền quản trị hoặc IP nằm trong danh sách trắng mới có thể truy cập.');

        confirm({
            title,
            content,
            onConfirm: async () => {
                try {
                    setSaving(true);
                    const updated = await maintenanceApi.updateConfig({ lockdown_enabled: !currentState });
                    setConfig(updated);
                    notificationService.toast('success', 'Đã lưu trạng thái hệ thống');
                    loadLogs();
                } catch (error) {
                    console.error(error);
                    notificationService.alert(t('common.error'), 'Lỗi khi lưu cấu hình', 'error');
                } finally {
                    setSaving(false);
                }
            }
        });
    };

    const handleAddIp = async () => {
        if (!newIp.trim()) {
            notificationService.alert('Lỗi', 'Vui lòng nhập IP hợp lệ', 'error');
            return;
        }
        try {
            setAddingIp(true);
            await maintenanceApi.addTrustedIP(newIp.trim(), newIpLabel.trim());
            setNewIp('');
            setNewIpLabel('');
            const data = await maintenanceApi.getConfig();
            setConfig(data);
            notificationService.toast('success', 'Đã thêm IP vào danh sách trắng');
        } catch (error: unknown) {
            console.error(error);
            const message = isAxiosError(error) ? error.response?.data?.message : undefined;
            notificationService.alert('Lỗi', message || 'Không thể thêm IP', 'error');
        } finally {
            setAddingIp(false);
        }
    };

    const handleDeleteIp = async (ip: string) => {
        confirm({
            title: 'Xóa IP tin cậy',
            content: `Gỡ bỏ IP ${ip} khỏi danh sách trắng?`,
            onConfirm: async () => {
                try {
                    await maintenanceApi.deleteTrustedIP(ip);
                    const data = await maintenanceApi.getConfig();
                    setConfig(data);
                    notificationService.toast('success', 'Đã xóa IP');
                } catch (error) {
                    console.error(error);
                    notificationService.alert('Lỗi', 'Lỗi khi xóa IP', 'error');
                }
            }
        });
    };

    if (configLoading && !config) {
        return (
            <div className="mnt-page">
                <div className="mnt-header">
                    <Skeleton width={40} height={40} borderRadius={12} margin="0 16px 0 0" />
                    <div style={{ flex: 1 }}>
                        <Skeleton width={300} height={28} margin="0 0 8px 0" />
                        <Skeleton width={450} height={18} />
                    </div>
                </div>

                <div className="mnt-layout">
                    <aside className="mnt-sidebar">
                        <Skeleton height={200} borderRadius={16} margin="0 0 16px 0" />
                        <Skeleton height={80} borderRadius={12} margin="0 0 16px 0" />
                        <Skeleton height={100} borderRadius={12} />
                    </aside>
                    <div className="mnt-content">
                        <Skeleton height={300} borderRadius={16} margin="0 0 24px 0" />
                        <Skeleton height={400} borderRadius={16} />
                    </div>
                </div>
            </div>
        );
    }

    if (!config) return null;

    return (
        <div className="mnt-page">
            {/* Page Header */}
            <div className="mnt-header">
                <div className="mnt-header-icon">
                    <Server size={28} />
                </div>
                <div>
                    <h1 className="mnt-header-title">{t('admin.maintenance.title', 'Maintenance Management')}</h1>
                    <p className="mnt-header-sub">{t('admin.maintenance.subtitle', 'Kiểm soát quyền truy cập và giám sát hệ thống toàn diện')}</p>
                </div>
                <div className={`mnt-system-badge ${config.lockdown_enabled ? 'badge-locked' : 'badge-online'}`}>
                    {config.lockdown_enabled ? <WifiOff size={14} /> : <Wifi size={14} />}
                    {config.lockdown_enabled ? t('admin.maintenance.lockdown_label', 'LOCKDOWN') : t('admin.maintenance.online_label', 'ONLINE')}
                </div>
            </div>

            {/* Main Layout: Sidebar + Content */}
            <div className="mnt-layout">

                {/* ── SECTION 1: System Control Sidebar ── */}
                <aside className="mnt-sidebar">
                    <div className="mnt-section-label">
                        <span className="mnt-section-num">01</span>
                        <span>{t('admin.maintenance.system_control', 'System Control')}</span>
                    </div>

                    {/* Lockdown Card */}
                    <div className={`mnt-lockdown-card ${config.lockdown_enabled ? 'is-locked' : ''}`}>
                        <div className="mnt-lockdown-header">
                            <div className="mnt-lockdown-icon">
                                <Shield size={20} />
                            </div>
                            <div>
                                <h3 className="mnt-lockdown-title">{t('admin.maintenance.system_firewall', 'System Firewall')}</h3>
                                <p className="mnt-lockdown-sub">{t('admin.maintenance.lockdown_mode', 'Lockdown Mode')}</p>
                            </div>
                        </div>

                        <div className="mnt-lockdown-toggle-row">
                            <div className="mnt-lockdown-status">
                                {config.lockdown_enabled ? (
                                    <span className="mnt-status-dot dot-danger" />
                                ) : (
                                    <span className="mnt-status-dot dot-success" />
                                )}
                                <span className="mnt-status-text">
                                    {config.lockdown_enabled ? t('admin.maintenance.status_blocking', 'Đang chặn truy cập') : t('admin.maintenance.status_normal', 'Hoạt động bình thường')}
                                </span>
                            </div>
                            <Switch
                                checked={config.lockdown_enabled}
                                onChange={() => handleToggleLockdown(config.lockdown_enabled)}
                                disabled={saving}
                            />
                        </div>

                        {config.lockdown_enabled ? (
                            <div className="mnt-lockdown-meta">
                                <div className="mnt-meta-row">
                                    <Activity size={13} />
                                    <span className="mnt-meta-label">{t('admin.maintenance.start_label', 'Bắt đầu')}</span>
                                    <span className="mnt-meta-val">
                                        {config.lockdown_enabled_at
                                            ? formatToVietnamTime(config.lockdown_enabled_at)
                                            : '—'}
                                    </span>
                                </div>
                                <div className="mnt-meta-row">
                                    <Lock size={13} />
                                    <span className="mnt-meta-label">{t('admin.maintenance.by_label', 'Bởi')}</span>
                                    <span className="mnt-meta-val mnt-meta-highlight">{config.lockdown_enabled_by || 'Unknown'}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="mnt-lockdown-idle">
                                <AlertTriangle size={15} />
                                <span>{t('admin.maintenance.idle_message', 'Hệ thống ở chế độ công khai')}</span>
                            </div>
                        )}
                    </div>

                    {/* Logging Toggle Card */}
                    <div className="mnt-logging-card">
                        <div className="mnt-logging-left">
                            <div className="mnt-logging-icon">
                                <Activity size={17} />
                            </div>
                            <div>
                                <p className="mnt-logging-title">{t('admin.maintenance.access_logs', 'Access Logs')}</p>
                                <p className="mnt-logging-sub">{t('admin.maintenance.access_logs_sub', 'Ghi lại các phiên bị chặn')}</p>
                            </div>
                        </div>
                        <Switch
                            checked={!!config.logging_enabled}
                            onChange={async (val: boolean) => {
                                const updated = await maintenanceApi.updateConfig({ logging_enabled: val });
                                setConfig(updated);
                                notificationService.toast('success', `Logging: ${val ? 'Enabled' : 'Disabled'}`);
                            }}
                        />
                    </div>

                    {/* Stats Summary */}
                    <div className="mnt-stats-row">
                        <div className="mnt-stat-box">
                            <span className="mnt-stat-num">{config.trusted_ips.length}</span>
                            <span className="mnt-stat-label">{t('admin.maintenance.trusted_ips', 'Trusted IPs')}</span>
                        </div>
                        <div className="mnt-stat-box">
                            <span className="mnt-stat-num">{logsTotal}</span>
                            <span className="mnt-stat-label">{t('admin.maintenance.log_events', 'Log Events')}</span>
                        </div>
                    </div>
                </aside>

                {/* Main Content: Section 2 + 3 */}
                <div className="mnt-content">

                    {/* ── SECTION 2: IP Whitelist ── */}
                    <div className="mnt-section">
                        <div className="mnt-section-label">
                            <span className="mnt-section-num">02</span>
                            <span>{t('admin.maintenance.ip_whitelist', 'IP Whitelist')}</span>
                            <Tag tone="purple" className="ml-auto">{config.trusted_ips.length} IPs</Tag>
                        </div>

                        <div className="mnt-card">
                            {/* Add IP Form */}
                            <div className="mnt-ip-add-container">
                                <div className="mnt-ip-input-box">
                                    <label className="mnt-field-label">
                                        <Globe size={13} /> Địa chỉ IP
                                    </label>
                                    <input
                                        type="text"
                                        className="mnt-fresh-custom-input"
                                        value={newIp}
                                        onChange={e => setNewIp(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddIp()}
                                        placeholder="e.g. 1.2.3.4"
                                    />
                                </div>
                                <div className="mnt-ip-input-box">
                                    <label className="mnt-field-label">
                                        <Wrench size={13} /> Mô tả (Label)
                                    </label>
                                    <input
                                        type="text"
                                        className="mnt-fresh-custom-input"
                                        value={newIpLabel}
                                        onChange={e => setNewIpLabel(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddIp()}
                                        placeholder="e.g. Office HQ"
                                    />
                                </div>
                                <div className="mnt-ip-btn-box">
                                    <label className="mnt-field-label" style={{ visibility: 'hidden' }}>Action</label>
                                    <Button
                                        variant="primary"
                                        onClick={handleAddIp}
                                        disabled={!newIp.trim() || addingIp}
                                        className="mnt-fresh-btn"
                                    >
                                        {addingIp ? <Spinner size={16} /> : <><Plus size={16} /> Cấp quyền</>}
                                    </Button>
                                </div>
                            </div>

                            {/* IP Table */}
                            <div className="mnt-table-wrap">
                                <table className="mnt-table">
                                    <thead>
                                        <tr>
                                            <th>{t('admin.maintenance.table_ip', 'IP ADDRESS')}</th>
                                            <th>{t('admin.maintenance.table_label', 'LABEL / DESCRIPTION')}</th>
                                            <th>{t('admin.maintenance.table_author', 'AUTHOR')}</th>
                                            <th style={{ width: 56 }}></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {config.trusted_ips.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="mnt-empty-cell">
                                                    <Globe size={28} className="mnt-empty-icon" />
                                                    <span>Chưa có IP nào được cấp quyền ưu tiên.</span>
                                                </td>
                                            </tr>
                                        ) : (
                                            config.trusted_ips.map((ip: TrustedIP) => (
                                                <tr key={ip.ip}>
                                                    <td>
                                                        <span className="mnt-ip-addr">{ip.ip}</span>
                                                    </td>
                                                    <td className="text-secondary">{ip.label || <span className="opacity-40">—</span>}</td>
                                                    <td className="text-xs text-secondary">{ip.added_by}</td>
                                                    <td>
                                                        <button className="mnt-del-btn" onClick={() => handleDeleteIp(ip.ip)} title={t('admin.maintenance.delete_ip_title', 'Xóa IP')}>
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* ── SECTION 3: Live Traffic Monitor ── */}
                    <div className="mnt-section">
                        <div className="mnt-section-label">
                            <span className="mnt-section-num">03</span>
                            <span>{t('admin.maintenance.live_traffic', 'Live Traffic Monitor')}</span>
                            <div className={`mnt-live-badge ${syncPulse ? 'pulse-new' : ''}`}>
                                <RefreshCw size={12} className={logsLoading ? 'animate-spin' : 'animate-spin-slow'} />
                                LIVE
                            </div>
                        </div>

                        <div className="mnt-card">
                            {/* Filter Bar */}
                            <div className="mnt-filter-bar">
                                <div className="mnt-filter-group">
                                    <span className="mnt-filter-label">{t('admin.maintenance.filter_label', 'Lọc nhật ký:')}</span>
                                    <div className="mnt-filter-btns">
                                        {['ALL', 'BLOCK', 'ALLOW'].map(f => (
                                            <button
                                                key={f}
                                                className={`mnt-filter-btn ${logActionFilter === f ? 'is-active' : ''} filter-${f.toLowerCase()}`}
                                                onClick={() => setLogActionFilter(f)}
                                            >
                                                {f}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="mnt-sync-info">
                                    <span className="mnt-showing-text">
                                        {t('admin.maintenance.showing_events', { current: logs.length, total: logsTotal })}
                                    </span>
                                    {lastSync && (
                                        <span className="mnt-last-sync">
                                            {t('admin.maintenance.synced_label', { time: formatToVietnamTime(lastSync, false) })}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Log Table */}
                            <div className="mnt-table-wrap">
                                <table className="mnt-table">
                                    <thead>
                                        <tr>
                                            <th>{t('admin.maintenance.table_time', 'TIME')}</th>
                                            <th>{t('admin.maintenance.table_action', 'ACTION')}</th>
                                            <th>{t('admin.maintenance.table_remote_ip', 'REMOTE IP')}</th>
                                            <th>{t('admin.maintenance.table_method', 'METHOD')}</th>
                                            <th>{t('admin.maintenance.table_endpoint', 'END POINT')}</th>
                                            <th>{t('admin.maintenance.table_reason', 'REASON')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {logs.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="mnt-empty-cell">
                                                    <Activity size={28} className="mnt-empty-icon" />
                                                    <span>Không phát hiện hoạt động nào trong phiên giám sát này.</span>
                                                </td>
                                            </tr>
                                        ) : (
                                            logs.map((log) => (
                                                <tr key={log._id}>
                                                    <td className="mnt-time-cell">
                                                        <span className="mnt-time-date">
                                                            {formatDateOnly(log.ts)}
                                                        </span>
                                                        <span className="mnt-time-hour">
                                                            {formatToVietnamTime(log.ts, false)}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span className={`mnt-badge badge-${log.action.toLowerCase()}`}>
                                                            {log.action === 'BLOCK' ? <Lock size={11} /> : <Activity size={11} />}
                                                            {log.action}
                                                        </span>
                                                    </td>
                                                    <td className="mnt-ip-addr">{log.ip}</td>
                                                    <td className="mnt-method-cell">{log.method}</td>
                                                    <td className="mnt-route-cell" title={log.route}>{log.route}</td>
                                                    <td className="mnt-reason-cell">{log.reason || '—'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {logsTotal > 0 && (
                                <div className="mnt-pagination">
                                    <AppPagination
                                        current={logsPage}
                                        pageSize={logsLimit}
                                        total={logsTotal}
                                        onChange={(page: number, pageSize?: number) => {
                                            setLogsPage(page);
                                            if (pageSize && pageSize !== logsLimit) {
                                                setLogsLimit(pageSize);
                                            }
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MaintenancePage;
