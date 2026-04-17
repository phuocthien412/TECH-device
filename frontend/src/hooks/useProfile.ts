import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';

// Profile Hook Return Type (chung cho cả Admin và Client)
export interface UserProfileData {
    full_name?: string;
    email?: string;
    avatar?: string;
    role?: string;
    department?: string;
    phone?: string;
}

export const useProfile = () => {
    return useQuery<UserProfileData>({
        queryKey: ['userProfile'],
        queryFn: async () => {
            const res = await axiosClient.get('/users/me');
            const data = (res as any).data || res;
            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useUpdateProfile = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: any) => {
            const res = await axiosClient.put('/users/me', payload);
            return (res as any).data || res;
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
            const res = await axiosClient.get('/roles');
            const list = (res as any).data as { key: string; name?: string }[];
            const map: Record<string, string> = {};
            list?.forEach((r) => {
                if (r?.key) {
                    map[r.key] = r.name || r.key;
                }
            });
            return map;
        },
        staleTime: 60 * 60 * 1000, // Roles seldom change
    });
};
