from pydantic import BaseModel, Field

class EngineeringProfile(BaseModel):
    """Durable engineering constraints loaded from company profile or store."""

    team_size: str = Field(description="Size of the engineering team.")
    cloud_provider: str = Field(description="Primary cloud or hosting provider.")
    ops_tolerance: str = Field(description="Operational maintenance tolerance.")
    primary_stack: str = Field(description="Core languages and frameworks.")
    budget_sensitivity: str = Field(description="Sensitivity to infrastructure and licensing costs.")
    compliance_requirements: str = Field(description="Regulatory or compliance needs.")

class OptionScore(BaseModel):
    """Score for a single candidate option on a criterion."""

    option: str = Field(description="Name of the candidate option.")
    score: int = Field(description="Score out of 10 (1-10).")

class CriterionScore(BaseModel):
    """Criterion weight, per-option scores, and rationale."""

    criterion: str = Field(description="Name of the evaluation criterion.")
    weight: int = Field(description="Percentage weight (1-100) assigned to this criterion.")
    scores: list[OptionScore] = Field(description="Scores (1-10) for each candidate option.")
    rationale: str = Field(default="", description="Concise justification for the assigned scores.")

class OptionSummary(BaseModel):
    """Final weighted score total and concrete trade-offs for one option."""

    option: str = Field(description="Name of the candidate option.")
    total: float = Field(description="Weighted total score out of 10 from calculate_weighted_score.")
    tradeoffs: list[str] = Field(description="Concrete key trade-offs, risks, or failure modes for this option.")


class DecisionMatrix(BaseModel):
    """Final structured decision output comparing any number of technical options."""

    options: list[str] = Field(description="List of all candidate options evaluated.")
    criteria_scores: list[CriterionScore] = Field(description="Per-criterion scores across all options.")
    option_summaries: list[OptionSummary] = Field(description="Final weighted totals and trade-offs per option.")
    recommendation: str = Field(description="Clear final recommendation grounded in the profile and scores.")