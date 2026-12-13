export interface WeightItem {
  id: number;
  label: string;
  weight: number;
  originalLabel: string;
}

export interface ActionRequest {
  name: string;
  args: Record<string, unknown>;
}