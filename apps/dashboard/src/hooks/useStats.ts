import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { ApiResponse, DashboardStats, BillingStatus } from '../types';

export function useStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<DashboardStats>>('/stats');
      return data.data;
    },
  });
}

/**
 * Plan, subscription state, and month-to-date usage.
 *
 * The server is the authority here — this hook only renders what it reports.
 * Never gate a paid feature on this value alone; the API enforces limits
 * independently.
 */
export function useBillingStatus() {
  return useQuery({
    queryKey: ['billing', 'status'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<BillingStatus>>('/billing/status');
      return data.data;
    },
  });
}
