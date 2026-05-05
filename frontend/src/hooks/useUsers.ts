import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { RoleItem } from '../types/admin';
import type { ApiResponse } from '../types/device';

interface RolePayload {
    key: string;
    name: string;
    description?: string;
    department_id?: string;
    permissions?: string[];
}

interface RoleUpdatePayload {
    name?: string;
    description?: string;
    department_id?: string | null;
    permissions?: string[];
}

export const useRoles = () => {
    return useQuery<RoleItem[]>({
        queryKey: ['roles'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<RoleItem[]>>('/roles');
            return res.data ?? [];
        },
        staleTime: 30 * 1000, // 30 seconds
    });
};

export const useCreateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: RolePayload) => {
            const res = await axiosClient.post<ApiResponse<RoleItem>>('/roles', payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        },
    });
};

export const useUpdateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ key, payload }: { key: string; payload: RoleUpdatePayload }) => {
            const res = await axiosClient.put<ApiResponse<RoleItem>>(`/roles/${key}`, payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        },
    });
};

export const useDeleteRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (key: string) => {
            const res = await axiosClient.delete<ApiResponse<null>>(`/roles/${key}`);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        },
    });
};
