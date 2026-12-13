export interface OptionScore {
  option: string;
  score: number;
}

export interface CriterionScore {
  criterion: string;
  weight: number;
  scores: OptionScore[];
  rationale: string;
}

export interface OptionSummary {
  option: string;
  total: number;
  tradeoffs: string[];
}

export interface DecisionMatrix {
  options: string[];
  criteria_scores: CriterionScore[];
  option_summaries: OptionSummary[];
  recommendation: string;
}
