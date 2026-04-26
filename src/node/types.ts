/**
 * types.ts - TypeScript 类型定义
 *
 * 定义仿真系统使用的核心类型，与 Python SimulationResult 对齐
 */

/**
 * 敏感性分析 tornado chart 数据项
 */
export interface SensitivityTornadoItem {
  param_name: string;
  impact_score: number;
  baseline_output: number;
  min_output: number;
  max_output: number;
  direction: "positive" | "negative";
  impact_range: number;
}

/**
 * 敏感性分析结果
 */
export interface SensitivityResult {
  output_metric: string;
  baseline_parameters: Record<string, unknown>;
  analysis_config: {
    n_rounds: number;
    n_hospitals: number;
    param_ranges: Record<string, [number, number, number]>;
  };
  baseline_output: number | null;
  sensitivity_results: Array<{
    param_name: string;
    param_range: number[];
    baseline_value: number;
    output_range: number[];
    impact_score: number;
    monotonic: boolean;
  }>;
  tornado_chart: SensitivityTornadoItem[];
  key_findings: string[];
}

/**
 * 医院策略枚举
 */
export enum StrategyEnum {
  FULL_COMPLIANCE = "完全合规",
  MINOR_VIOLATION = "轻度违规",
  MODERATE_VIOLATION = "中度违规",
  SEVERE_VIOLATION = "重度违规",
}

/**
 * 监管方检查方式枚举
 */
export enum InspectionTypeEnum {
  LOW_FREQ_RANDOM = "低频随机",
  MED_FREQ_RANDOM = "中频随机",
  HIGH_FREQ_RANDOM = "高频随机",
  FULL_SMART_AUDIT = "全量智能审核",
}

/**
 * 医院状态
 */
export interface HospitalState {
  strategy: StrategyEnum | string;
  violation_level: number;
  detected: boolean;
  penalty: number;
  cumulative_payoff: number;
}

/**
 * 监管方状态
 */
export interface RegulatorState {
  strategy: InspectionTypeEnum | string;
  inspection_count: number;
  detection_count: number;
  cost: number;
  cumulative_payoff: number;
}

/**
 * 均衡策略对
 */
export interface EquilibriumPair {
  hospital_strategy: string;
  regulator_strategy: string;
  hospital_payoff: number;
  regulator_payoff: number;
  detection_rate: number;
  equilibrium_weight: number;
}

/**
 * 均衡分析结果
 */
export interface EquilibriumAnalysis {
  equilibrium_type: string;
  stability_score: number;
  recommended_regulator_strategy: string;
  recommended_hospital_strategy: string;
  summary: string | Record<string, unknown>;
  pairs: EquilibriumPair[];
}

/**
 * 威慑效果指标
 */
export interface DeterrenceMetrics {
  initial_violation_rate: number;
  final_violation_rate: number;
  violation_reduction: number;
  initial_detection_rate: number;
  final_detection_rate: number;
  detection_improvement: number;
  equilibrium_violation_level: number;
  deterrence_effect_score: number;
}

/**
 * 政策建议
 */
export interface PolicyRecommendation {
  strategy_type: string;
  description: string;
  expected_impact: string;
  confidence: number;
}

/**
 * 单轮仿真记录
 */
export interface RoundRecord {
  round: number;
  hospital_states: HospitalState[];
  regulator_state: RegulatorState;
  average_violation_rate: number;
  average_detection_rate: number;
}

/**
 * 仿真统计结果
 */
export interface SimulationStatistics {
  total_rounds: number;
  total_hospitals: number;
  average_hospital_payoff: number;
  average_regulator_payoff: number;
  average_violation_rate: number;
  average_detection_rate: number;
  strategy_distribution: Record<string, number>;
}

/**
 * 完整仿真结果
 */
export interface SimulationResult {
  n_rounds: number;
  n_hospitals: number;
  simulation: {
    rounds: RoundRecord[];
    statistics: SimulationStatistics;
    parameters: Record<string, unknown>;
    n_rounds?: number;
    n_hospitals?: number;
  };
  equilibrium: EquilibriumAnalysis;
  deterrence_metrics: DeterrenceMetrics;
  policy_recommendations: PolicyRecommendation[] | Record<string, unknown>;
}
