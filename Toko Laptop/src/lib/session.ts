import { QueryClient } from "@tanstack/react-query";

const ME_QUERY_KEY = ["auth", "me"] as const;

let queryClient: QueryClient | null = null;

export function setSessionQueryClient(client: QueryClient) {
  queryClient = client;
}

export function beginSession() {
  queryClient?.invalidateQueries({
    queryKey: ME_QUERY_KEY,
  });
}

export function endSession() {
  queryClient?.clear();
}
