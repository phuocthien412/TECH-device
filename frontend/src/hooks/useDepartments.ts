import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import { departmentApi, type DepartmentCreate, type DepartmentUpdate } from '../api/departmentApi';

export const useDepartments = () => {
    return useQuery({
        queryKey: ['departments'],
        queryFn: async () => {
            const data = await departmentApi.getAll();
            return data;
        },
        staleTime: 30 * 1000, // 30 seconds
    });
};

export const useCreateDepartment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: DepartmentCreate) => {
            return await departmentApi.create(payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        }
    });
};

export const useUpdateDepartment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: DepartmentUpdate }) => {
            return await departmentApi.update(id, payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        }
    });
};

export const useDeleteDepartment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id: string) => {
            return await departmentApi.delete(id);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        }
    });
};

export const useAssignRoleToDepartment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ roleKey, departmentId }: { roleKey: string; departmentId: string }) => {
            const response = await axiosClient.put(`/roles/${roleKey}`, {
                department_id: departmentId
            });
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['departments'] });
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};

export const useRemoveRoleFromDepartment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (roleKey: string) => {
            const response = await axiosClient.put(`/roles/${roleKey}`, {
                department_id: null
            });
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['departments'] });
            queryClient.invalidateQueries({ queryKey: ['roles'] });
        }
    });
};
