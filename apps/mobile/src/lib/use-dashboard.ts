import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.dashboard.getForActiveWorkspace.query(),
  })

export const useVendors = () =>
  useQuery({ queryKey: ['vendors'], queryFn: () => api.vendor.getAll.query({}) })
