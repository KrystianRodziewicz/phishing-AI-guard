export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type WarningCategory =
  | "domain"
  | "brand_mismatch"
  | "form"
  | "prompt_injection"
  | "ml_model";

export interface AnalysisWarning {
  code: string;
  category: WarningCategory;
  severity: RiskLevel;
  title: string;
  explanation: string;
  evidence?: string;
  details?: Record<string, string | number | boolean>;
}

export interface PageAnalysisInput {
  url: string;
  title: string;
  hostname: string;
  protocol: string;
  forms: {
    hasPasswordField: boolean;
    action: string | null;
    method: string;
  }[];
  hiddenTexts: string[];
  visibleTextSample: string;
}

export interface AnalysisSuccess {
  ok: true;
  url: string;
  timestamp: string;
  riskLevel: RiskLevel;
  source: "rules" | "ml" | "rules+ml";
  warnings: AnalysisWarning[];
}

export interface AnalysisFailure {
  ok: false;
  error: string;
}

export type AnalysisResult = AnalysisSuccess | AnalysisFailure;