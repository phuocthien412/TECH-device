import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import type { User } from '../types/auth';
import type { RoleItem, ApiResponse } from '../types/admin';
import { useAppStore } from '../store/useAppStore';

export const useUsers = () => {
    const currentUser = useAppStore(state => state.user);

    return useQuery({
        queryKey: ['users'],
        queryFn: async () => {
            const response = await axiosClient.get<ApiResponse<User[]>>('/users');
            const data = response as unknown as ApiResponse<User[]>;
            
            const currentId = currentUser?.id || currentUser?._id;
            const currentEmail = currentUser?.email;

            return (data.data ?? []).filter((u) => {
                if (u.role === 'admin') return false;
                const uid = u.id || u._id;
                if (currentId && uid && uid === currentId) return false;
                if (currentEmail && u.email === currentEmail) return false;
                return true;
            });
        },
        staleTime: 5 * 60 * 1000,
    });
};

export const useRoles = () => {
    return useQuery({
        queryKey: ['roles'],
        queryFn: async () => {
            const response = await axiosClient.get('/roles');
            return ((response as any).data || []) as RoleItem[];
        },
        staleTime: 60 * 60 * 1000, // 1 hour
    });
};

export const useUpdateUserStatus = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ userId, isActive }: { userId: string; isActive: boolean }) => {
            const response = await axiosClient.patch(`/users/${userId}/status`, null, {
                params: { is_active: isActive },
            });
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        }
    });
};

export const useUpdateUserRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
            const response = await axiosClient.put(`/users/${userId}/role`, { role });
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        }
    });
};

export const useCreateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: { key: string; name: string; description?: string; department_id?: string; permissions?: string[] }) => {
            const response = await axiosClient.post('/roles', payload);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};

export const useUpdateRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ key, payload }: { key: string; payload: any }) => {
            const response = await axiosClient.put(`/roles/${key}`, payload);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};

export const useDeleteRole = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (key: string) => {
            const response = await axiosClient.delete(`/roles/${key}`);
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};
