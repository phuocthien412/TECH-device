import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { Device, ApiResponse, ServiceActionRecord } from '../types/device';
import { notificationStream } from '../services/notificationService';

interface BaseDeviceListParams {
    skip?: number;
    limit?: number;
    search?: string;
    enabled?: boolean;
}

interface SyncServiceActionParams {
    deviceId: string;
    status: string;
    startDate: string;
    endDate?: string;
}

export const useSrlDevicesList = (params: BaseDeviceListParams) => {
    return useQuery<Device[]>({
        queryKey: ['srlDevices', params.skip, params.limit, params.search],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: {
                    skip: params.skip,
                    limit: params.limit,
                    ...(params.search ? { search: params.search } : {}),
                },
            });
            return Array.isArray(res.data) ? res.data : [];
        },
        enabled: params.enabled,
        placeholderData: keepPreviousData,
        staleTime: 5 * 60 * 1000,
    });
};

export const useSrlAllDevices = () => {
    return useQuery<Device[]>({
        queryKey: ['srlAllDevices'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: { limit: 10000 },
            });
            return res.success && Array.isArray(res.data) ? res.data : [];
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useSrlDevicesRealtime = () => {
    const queryClient = useQueryClient();

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | null = null;

        const unsubscribe = notificationStream.subscribeSrlDevicesChanged(() => {
            if (timer) clearTimeout(timer);

            // Debounce kết hợp random jitter (150ms - 450ms)
            // Giúp triệt tiêu hiện tượng thundering herd khi nhiều tab/client cùng nhận event SSE
            const jitter = Math.floor(Math.random() * 300) + 150;
            timer = setTimeout(() => {
                void queryClient.invalidateQueries({ queryKey: ['srlAllDevices'] });
            }, jitter);
        });

        return () => {
            if (timer) clearTimeout(timer);
            unsubscribe();
        };
    }, [queryClient]);
};

export const useSrlDevicesCount = (search?: string) => {
    return useQuery<number>({
        queryKey: ['srlDevicesCount', search ?? ''],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count', {
                params: search ? { search } : undefined,
            });
            return res.success ? res.data.count : 0;
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateSrlDeviceNote = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, note, display }: { id: string; note: string; display: Record<string, unknown> }) => {
            const newDisplay = { ...display, Note: note };
            const res = await axiosClient.put<ApiResponse<Device>>(`/srl/devices/${id}`, { display: newDisplay });
            return res.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.id] });
        },
    });
};

export const useDeleteSrlDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            return await axiosClient.delete<ApiResponse<null>>(`/srl/devices/${id}`);
        },
        onSuccess: (_, id) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevicesCount'] });
            queryClient.removeQueries({ queryKey: ['srlDevice', id] });
        },
    });
};

export const useSrlDevice = (id?: string) => {
    return useQuery<Device>({
        queryKey: ['srlDevice', id],
        queryFn: async () => {
            if (!id) throw new Error('ID Required');
            const res = await axiosClient.get<ApiResponse<Device>>(`/srl/devices/${id}`);
            return res.data;
        },
        enabled: Boolean(id),
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateSrlDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: Partial<Device> }) => {
            const res = await axiosClient.put<ApiResponse<Device>>(`/srl/devices/${id}`, payload);
            return res.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.id] });
        },
    });
};

export const useSyncServiceActions = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ deviceId, status, startDate, endDate }: SyncServiceActionParams) => {
            const res = await axiosClient.get<ApiResponse<{ data: ServiceActionRecord[] }>>('/srl/service-actions', {
                params: { device_id: deviceId },
            });
            const actions = res.data?.data ?? [];
            const match = actions.find((action) => action.status === status) ?? actions[0];

            if (match?._id) {
                return axiosClient.put<ApiResponse<ServiceActionRecord>>(`/srl/service-actions/${match._id}`, {
                    status,
                    start_date: startDate,
                    end_date: endDate ?? undefined,
                });
            }
            return axiosClient.post<ApiResponse<ServiceActionRecord>>('/srl/service-actions', {
                device_id: deviceId,
                status,
                start_date: startDate,
                end_date: endDate ?? undefined,
            });
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevice', variables.deviceId] });
        },
    });
};

export const useDeleteServiceActionsByDevice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (deviceId: string) => {
            const res = await axiosClient.get<ApiResponse<{ data: ServiceActionRecord[] }>>('/srl/service-actions', {
                params: { device_id: deviceId },
            });
            const actions = res.data?.data ?? [];
            for (const action of actions) {
                await axiosClient.delete(`/srl/service-actions/${action._id}`);
            }
        },
        onSuccess: (_, deviceId) => {
            queryClient.invalidateQueries({ queryKey: ['srlDevice', deviceId] });
        },
    });
};

export const useSaveImportSrlDevices = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: Record<string, unknown>[]) => {
            const res = await axiosClient.post<ApiResponse<any>>('/srl/import/save', payload);
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['srlDevices'] });
            queryClient.invalidateQueries({ queryKey: ['srlDevicesCount'] });
            queryClient.invalidateQueries({ queryKey: ['srlAllDevices'] });
        },
    });
};

export const useSmartImportPrompt = () => {
    return useQuery<string>({
        queryKey: ['smartImportPrompt'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<string>>('/srl/import/standard-prompt');
            return res.data ?? 'No instructions found.';
        },
        staleTime: Infinity,
    });
};

export const useSmartImportPreview = () => {
    return useMutation({
        mutationFn: async (textData: string) => {
            const formData = new FormData();
            formData.append('content', textData);
            const res = await axiosClient.post<ApiResponse<unknown>>('/srl/import/preview', formData, {
                transformRequest: [(data, headers) => {
                    delete headers['Content-Type'];
                    return data;
                }],
            });
            return res.data;
        },
    });
};
