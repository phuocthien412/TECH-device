import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { ApiResponse } from '../types/device';

import type { UserRole } from '../types/auth';

export interface UserProfileData {
    full_name?: string;
    email?: string;
    avatar?: string;
    role?: UserRole;
    department?: string;
    phone?: string;
}

interface ProfileUpdatePayload {
    full_name?: string;
    phone?: string;
    avatar?: string;
}

interface RoleListItem {
    key: string;
    name?: string;
}

export const useProfile = () => {
    return useQuery<UserProfileData>({
        queryKey: ['userProfile'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<UserProfileData>>('/users/me');
            return res.data;
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateProfile = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: ProfileUpdatePayload) => {
            const res = await axiosClient.put<ApiResponse<UserProfileData>>('/users/me', payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['userProfile'] });
        },
    });
};

export const useRoles = () => {
    return useQuery<Record<string, string>>({
        queryKey: ['rolesList'],
        queryFn: async () => {
            const res = await axiosClient.get<ApiResponse<RoleListItem[]>>('/roles');
            const list = res.data ?? [];
            const map: Record<string, string> = {};
            list.forEach((r) => {
                if (r?.key) {
                    map[r.key] = r.name ?? r.key;
                }
            });
            return map;
        },
        staleTime: 60 * 60 * 1000,
    });
};
