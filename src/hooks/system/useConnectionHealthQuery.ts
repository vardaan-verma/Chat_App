import { useQuery } from "@tanstack/react-query";
import { checkConnectionHealth } from "@/services/api-client";

export function useConnectionHealthQuery() {
  return useQuery({
    queryKey: ["connectionHealth"],
    queryFn: checkConnectionHealth,
    staleTime: 25000,
    refetchInterval: 30000,
    retry: 2,
  });
}
