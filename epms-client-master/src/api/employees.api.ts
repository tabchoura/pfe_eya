import api from './axios';
import type { ApiResponse, EmployeeProfile, PaginatedResponse } from '@/types';

export const employeesApi = {
  getAll: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<PaginatedResponse<EmployeeProfile>>>('/employees', { params }),

  getById: (id: string) =>
    api.get<ApiResponse<EmployeeProfile>>(`/employees/${id}`),

  create: (data: Record<string, unknown>) =>
    api.post<ApiResponse<EmployeeProfile>>('/employees', data),

  update: (id: string, data: Record<string, unknown>) =>
    api.put<ApiResponse<EmployeeProfile>>(`/employees/${id}`, data),
};
