import axiosClient from './axiosClient';

export interface TrustedIP {
    ip: string;
    label?: string;
    added_at?: string;
    added_by?: string;
}

export interface MaintenanceConfig {
    lockdown_enabled: boolean;
    trusted_ips: TrustedIP[];
    lockdown_enabled_at?: string | null;
    lockdown_enabled_by?: string | null;
    logging_enabled?: boolean;
    log_max_size_mb?: number;
    log_max_archives?: number;
}

export interface MaintenanceLogEntry {
    _id: string;
    ts: string;
    action: string;
    ip: string;
    method: string;
    route: string;
    user?: string;
    reason?: string;
}

export const maintenanceApi = {
    getConfig: async (): Promise<MaintenanceConfig> => {
        const response = await axiosClient.get<{ data: MaintenanceConfig }>('/admin/maintenance');
        return (response as any).data;
    },

    updateConfig: async (data: Partial<MaintenanceConfig>): Promise<MaintenanceConfig> => {
        const response = await axiosClient.patch<{ data: MaintenanceConfig }>('/admin/maintenance', data);
        return (response as any).data;
    },

    addTrustedIP: async (ip: string, label: string): Promise<TrustedIP> => {
        const response = await axiosClient.post<{ data: TrustedIP }>('/admin/maintenance/trusted-ips', { ip, label });
        return (response as any).data;
    },

    deleteTrustedIP: async (ip: string): Promise<void> => {
        await axiosClient.delete(`/admin/maintenance/trusted-ips/${encodeURIComponent(ip)}`);
    },

    getLogs: async (page: number, limit: number, action?: string): Promise<{logs: MaintenanceLogEntry[], total: number}> => {
        const params: Record<string, string | number> = { page, limit };
        if (action && action !== "ALL") params.action = action;
        const response = await axiosClient.get<{ data: { logs: MaintenanceLogEntry[], total: number } }>('/admin/maintenance/logs', { params });
        return (response as any).data;
    }
};
