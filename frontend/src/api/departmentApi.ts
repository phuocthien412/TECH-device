// src/api/departmentApi.ts
import axiosClient from './axiosClient';

export interface Department {
    _id: string;
    code: string;
    name: string;
    description?: string;
    role_count?: number;
    created_at?: string;
    updated_at?: string;
}

export interface DepartmentCreate {
    code?: string;
    name: string;
    description?: string;
}

export interface DepartmentUpdate {
    name?: string;
    description?: string;
}

export interface DepartmentResponse {
    success: boolean;
    data: Department;
    message: string;
}

export interface DepartmentListResponse {
    success: boolean;
    data: Department[];
    message: string;
}

export const departmentApi = {
    getAll: async (): Promise<Department[]> => {
        const response = await axiosClient.get<DepartmentListResponse>('/departments');
        if (response && (response as any).success && (response as any).data) {
            return (response as any).data;
        }
        return [];
    },

    create: async (data: DepartmentCreate): Promise<Department> => {
        const response = await axiosClient.post<DepartmentResponse>('/departments', data);
        return (response as any).data;
    },

    update: async (id: string, data: DepartmentUpdate): Promise<Department> => {
        const response = await axiosClient.put<DepartmentResponse>(`/departments/${id}`, data);
        return (response as any).data;
    },

    delete: async (id: string): Promise<void> => {
        await axiosClient.delete(`/departments/${id}`);
    }
};
