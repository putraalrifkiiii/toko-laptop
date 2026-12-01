import { apiPost } from "@/lib/api";
import type { NeedKey } from "@/lib/spk";

export interface SpkApiResult {
  rank: number;
  id: string;
  name: string;
  brand: string;
  price: number;
  score: number;
  spk: {
    cpu: number;
    gpu: number;
    ramGb: number;
    storageGb: number;
  };
}

export interface SpkApiResponse {
  profile: NeedKey;
  label: string;
  weights: {
    key: string;
    label: string;
    weight: number;
  }[];
  consistency: {
    n: number;
    lambda_max: number;
    ci: number;
    ri: number;
    cr: number;
    consistent: boolean;
    ri_unavailable: boolean;
  };
  results: SpkApiResult[];
}

export async function calculateSpkRanking(
  profile: NeedKey,
  matrix: number[][],
): Promise<SpkApiResponse> {
  return apiPost<SpkApiResponse>(`/spk/profiles/${profile}/ranking`, {
    matrix,
  });
}
