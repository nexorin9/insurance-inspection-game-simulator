/**
 * report_generator.ts - HTML 可视化报告生成器
 *
 * 基于 D3 生成含图表的 HTML 报告，包含威慑效果折线图、
 * Nash均衡散点图、策略分布饼图等。
 */

import { writeFileSync } from "fs";
import { resolve } from "path";
import type {
  SimulationResult,
  SimulationStatistics,
  DeterrenceMetrics,
  EquilibriumAnalysis,
  PolicyRecommendation,
  SensitivityResult,
  SensitivityTornadoItem,
} from "./types.js";

// D3 namespace - initialized by initD3() before use
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _d3Lib: any = null;

/**
 * Initialize D3 with jsdom DOM - must be called before any D3 chart functions
 */
async function initD3(): Promise<any> {
  if (!_d3Lib) {
    const { JSDOM } = await import("jsdom");
    const dom = new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>");
    (global as any).document = dom.window.document;
    _d3Lib = await import("d3");
  }
  return _d3Lib;
}

/**
 * 威慑效果折线图数据
 */
interface DeterrenceLineData {
  round: number;
  violationRate: number;
  detectionRate: number;
}

/**
 * 策略分布饼图数据
 */
interface StrategyPieData {
  strategy: string;
  count: number;
  percentage: number;
}

/**
 * 摘要卡片数据
 */
interface SummaryCard {
  title: string;
  value: string;
  subtitle?: string;
  highlight?: boolean;
}

/**
 * 图表数据构建器
 */
function buildDeterrenceLineData(results: SimulationResult): DeterrenceLineData[] {
  const rounds: any[] = results.simulation.rounds || [];
  return rounds.map((r) => ({
    round: r.round,
    violationRate: r.avg_violation_level ?? r.average_violation_rate ?? 0,
    detectionRate: r.detection_rate ?? r.average_detection_rate ?? 0,
  }));
}

/**
 * 构建策略分布饼图数据
 */
function buildStrategyPieData(stats: any): StrategyPieData[] {
  const dist: Record<string, number> =
    (stats && (stats.final_violation_distribution || stats.strategy_distribution)) || {};
  const total = Object.values(dist).reduce((s: number, v: number) => s + v, 0);
  return Object.entries(dist).map(([strategy, count]) => ({
    strategy,
    count,
    percentage: total > 0 ? (count / total) * 100 : 0,
  }));
}

/**
 * 构建摘要卡片数据
 */
function buildSummaryCards(
  stats: any,
  deterrence: DeterrenceMetrics,
  equilibrium: EquilibriumAnalysis
): SummaryCard[] {
  const cards: SummaryCard[] = [
    {
      title: "均衡威慑得分",
      value: deterrence.deterrence_effect_score.toFixed(3),
      subtitle: "越高表示威慑效果越好",
      highlight: true,
    },
    {
      title: "违规率变化",
      value: `${(deterrence.initial_violation_rate * 100).toFixed(1)}% → ${(deterrence.final_violation_rate * 100).toFixed(1)}%`,
      subtitle: `降幅 ${(deterrence.violation_reduction * 100).toFixed(1)}%`,
    },
    {
      title: "检测率变化",
      value: `${(deterrence.initial_detection_rate * 100).toFixed(1)}% → ${(deterrence.final_detection_rate * 100).toFixed(1)}%`,
      subtitle: `提升 ${(deterrence.detection_improvement * 100).toFixed(1)}%`,
    },
    {
      title: "推荐监管策略",
      value: equilibrium.recommended_regulator_strategy,
      subtitle: "长期均衡最优策略",
    },
    {
      title: "平均医院收益",
      value: ((stats && (stats.average_hospital_payoff || stats.average_hospital_payoff_per_round)) || 0).toFixed(2),
      subtitle: "仿真期间平均值",
    },
    {
      title: "推荐医院策略",
      value: equilibrium.recommended_hospital_strategy,
      subtitle: "应对推荐监管策略的最优选择",
    },
  ];
  return cards;
}

/**
 * 生成 D3 威慑效果折线图 SVG
 */
function renderDeterrenceLineChart(d3: any, data: DeterrenceLineData[]): string {
  if (data.length === 0) return "<p class='chart-empty'>无仿真数据</p>";

  const margin = { top: 20, right: 80, bottom: 40, left: 60 };
  const width = 700 - margin.left - margin.right;
  const height = 300 - margin.top - margin.bottom;

  const svg = d3
    .create("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const xScale = d3
    .scaleLinear()
    .domain(d3.extent(data, (d: any) => d.round))
    .range([0, width]);

  const yScale = d3.scaleLinear().domain([0, 1]).range([height, 0]);

  // Grid lines
  g.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5).tickSize(-height).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  g.append("g")
    .attr("class", "grid")
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-width).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  // X axis
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5))
    .selectAll("text")
    .attr("font-size", "11px");

  // Y axis
  g.append("g")
    .call(d3.axisLeft(yScale).ticks(5).tickFormat((d: any) => `${(Number(d) * 100).toFixed(0)}%`))
    .selectAll("text")
    .attr("font-size", "11px");

  // Y axis label
  g.append("text")
    .attr("transform", "rotate(-90)")
    .attr("y", -45)
    .attr("x", -height / 2)
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .attr("fill", "#666")
    .text("比率");

  // X axis label
  g.append("text")
    .attr("y", height + 35)
    .attr("x", width / 2)
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .attr("fill", "#666")
    .text("仿真轮次");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const line = (d3 as any).line()
    .x((d: any) => xScale(d.round))
    .y((d: any) => yScale(d.violationRate))
    .curve(d3.curveMonotoneX);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const line2 = (d3 as any).line()
    .x((d: any) => xScale(d.round))
    .y((d: any) => yScale(d.detectionRate))
    .curve(d3.curveMonotoneX);

  // Violation rate line
  g.append("path")
    .datum(data)
    .attr("fill", "none")
    .attr("stroke", "#e74c3c")
    .attr("stroke-width", 2)
    .attr("d", line);

  // Detection rate line
  g.append("path")
    .datum(data)
    .attr("fill", "none")
    .attr("stroke", "#27ae60")
    .attr("stroke-width", 2)
    .attr("d", line2);

  // Legend
  const legend = svg.append("g").attr("transform", `translate(${width - 60}, ${margin.top})`);
  legend
    .append("rect")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", 14)
    .attr("height", 3)
    .attr("fill", "#e74c3c");
  legend.append("text").attr("x", 18).attr("y", 4).attr("font-size", "11px").attr("fill", "#333").text("违规率");
  legend
    .append("rect")
    .attr("x", 0)
    .attr("y", 12)
    .attr("width", 14)
    .attr("height", 3)
    .attr("fill", "#27ae60");
  legend.append("text").attr("x", 18).attr("y", 16).attr("font-size", "11px").attr("fill", "#333").text("检测率");

  return svg.node()?.outerHTML || "";
}

/**
 * 生成 D3 策略分布饼图 SVG
 */
function renderStrategyPieChart(d3: any, data: StrategyPieData[]): string {
  if (data.length === 0) return "<p class='chart-empty'>无策略分布数据</p>";

  const width = 300;
  const height = 300;
  const radius = Math.min(width, height) / 2 - 20;
  const color = d3.scaleOrdinal()
    .domain(data.map((d: any) => d.strategy))
    .range(["#3498db", "#e74c3c", "#f39c12", "#9b59b6", "#1abc9c", "#34495e"]);

  const svg = d3.create("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${width / 2},${height / 2})`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pie = (d3 as any).pie()
    .value((d: any) => d.count)
    .sort(null)
    .padAngle(0.03);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arc = (d3 as any).arc()
    .innerRadius(radius * 0.45)
    .outerRadius(radius);

  const pieData = pie(data);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arcs = g.selectAll("path")
    .data(pieData)
    .enter()
    .append("path");

  arcs
    .attr("d", arc as unknown as string)
    .attr("fill", (d: any) => color(d.data.strategy))
    .attr("stroke", "#fff")
    .attr("stroke-width", 2)
    .append("title")
    .text((d: any) => `${d.data.strategy}: ${d.data.percentage.toFixed(1)}%`);

  // Labels
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const labelArc = (d3 as any).arc()
    .innerRadius(radius * 0.7)
    .outerRadius(radius * 0.7);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  g.selectAll("text")
    .data(pieData)
    .enter()
    .append("text")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .attr("transform", (d: any) => `translate(${labelArc(d)})`)
    .attr("text-anchor", "middle")
    .attr("font-size", "10px")
    .attr("fill", "#fff")
    .attr("font-weight", "bold")
    .text((d: any) => (d.data.percentage > 8 ? `${d.data.percentage.toFixed(0)}%` : ""));

  return svg.node()?.outerHTML || "";
}

/**
 * 生成威慑效果分析条形图（横向）
 */
function renderDeterrenceBarChart(d3: any, equilibrium: EquilibriumAnalysis): string {
  const pairs = equilibrium.pairs || [];
  if (pairs.length === 0) return "<p class='chart-empty'>无均衡分析数据</p>";

  const margin = { top: 20, right: 120, bottom: 30, left: 120 };
  const width = 600 - margin.left - margin.right;
  const height = Math.max(pairs.length * 40, 150) - margin.top - margin.bottom;

  const svg = d3.create("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const strategies = pairs.map((p: any) => `${p.hospital_strategy} vs ${p.regulator_strategy}`);
  const xScale = d3.scaleLinear().domain([0, 1]).range([0, width]);
  const yScale = d3.scaleBand().domain(strategies).range([0, height]).padding(0.25);

  // Grid
  g.append("g")
    .call(d3.axisTop(xScale).ticks(5).tickSize(-height).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  g.append("g")
    .call(d3.axisLeft(yScale))
    .selectAll("text")
    .attr("font-size", "10px");

  // X axis
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5).tickFormat((d: any) => `${(Number(d) * 100).toFixed(0)}%`))
    .selectAll("text")
    .attr("font-size", "10px");

  // Bars - detection rate
  g.selectAll(".bar-detect")
    .data(pairs)
    .enter()
    .append("rect")
    .attr("class", "bar-detect")
    .attr("x", 0)
    .attr("y", (_: any, i: number) => yScale(strategies[i]) || 0)
    .attr("width", (d: any) => xScale(d.detection_rate))
    .attr("height", yScale.bandwidth())
    .attr("fill", "#27ae60")
    .attr("opacity", 0.8);

  // Bars - equilibrium weight
  g.selectAll(".bar-weight")
    .data(pairs)
    .enter()
    .append("rect")
    .attr("class", "bar-weight")
    .attr("x", 0)
    .attr("y", (_: any, i: number) => (yScale(strategies[i]) || 0) + yScale.bandwidth() * 0.6)
    .attr("width", (d: any) => xScale(d.equilibrium_weight))
    .attr("height", yScale.bandwidth() * 0.35)
    .attr("fill", "#3498db")
    .attr("opacity", 0.8);

  // Legend
  const legend = svg.append("g").attr("transform", `translate(${width - 80}, ${margin.top})`);
  legend.append("rect").attr("x", 0).attr("y", 0).attr("width", 12).attr("height", 12).attr("fill", "#27ae60");
  legend.append("text").attr("x", 16).attr("y", 10).attr("font-size", "10px").attr("fill", "#333").text("检测率");
  legend.append("rect").attr("x", 0).attr("y", 16).attr("width", 12).attr("height", 8).attr("fill", "#3498db");
  legend.append("text").attr("x", 16).attr("y", 24).attr("font-size", "10px").attr("fill", "#333").text("均衡权重");

  return svg.node()?.outerHTML || "";
}

/**
 * 生成政策建议列表 HTML
 */
function renderPolicyRecommendations(policyRecs: any): string {
  if (!policyRecs || typeof policyRecs !== "object") {
    return '<div class="policy-empty">暂无政策建议</div>';
  }

  // 新版 dict 格式：直接使用 policy_text 字段
  if ((policyRecs as any).policy_text) {
    const text = (policyRecs as any).policy_text as string;
    // 将纯文本转换为带格式的HTML，保留换行
    const lines = text.split("\n").filter((line: string) => line.trim() !== "");
    const formattedLines = lines
      .map((line: string) => {
        if (line.startsWith("=") || line.startsWith("医保") || line.startsWith("【")) {
          return `<div class="policy-section-title">${line.replace(/=/g, "").trim()}</div>`;
        }
        return `<div class="policy-line">${line}</div>`;
      })
      .join("");
    return `<div class="policy-text-format">${formattedLines}</div>`;
  }

  // 旧版 array 格式（保持向后兼容）
  const recsArray: any[] = [];
  if (Array.isArray(policyRecs)) {
    recsArray.push(...policyRecs);
  } else {
    // Handle dict format: { inspection_frequency: {...}, penalty_intensity: {...}, ... }
    for (const [key, value] of Object.entries(policyRecs)) {
      if (key === "policy_text" || key === "key_insights" || key === "action_items") continue;
      if (value && typeof value === "object") {
        recsArray.push({ strategy_type: key, ...(value as object) });
      }
    }
  }

  if (recsArray.length === 0) {
    return '<div class="policy-empty">暂无政策建议</div>';
  }

  const items = recsArray
    .map((rec: any) => `
    <div class="policy-item">
      <div class="policy-type">${rec.strategy_type || rec.type || "通用建议"}</div>
      <div class="policy-desc">${rec.description || rec.recommendation || ""}</div>
      ${rec.expected_impact ? `<div class="policy-impact">预期影响: ${rec.expected_impact}</div>` : ""}
      ${rec.confidence !== undefined ? `<div class="policy-confidence">置信度: <span class="confidence-bar"><span class="confidence-fill" style="width: ${(rec.confidence * 100).toFixed(0)}%"></span></span> ${(rec.confidence * 100).toFixed(0)}%</div>` : ""}
      ${rec.optimal_range ? `<div class="policy-range">建议区间: ${rec.optimal_range.min}~${rec.optimal_range.max} ${rec.optimal_range.unit}（最优: ${rec.optimal_range.optimal} ${rec.optimal_range.unit}）</div>` : ""}
    </div>
  `)
    .join("");

  // 额外显示关键洞察和行动建议
  let extrasHtml = "";
  if (!Array.isArray(policyRecs)) {
    const insights = (policyRecs as any).key_insights;
    if (insights && Array.isArray(insights) && insights.length > 0) {
      extrasHtml += `<div class="policy-extra-section"><div class="policy-extra-title">关键洞察</div>`;
      extrasHtml += insights.map((insight: string) => `<div class="policy-insight">${insight}</div>`).join("");
      extrasHtml += `</div>`;
    }
    const actions = (policyRecs as any).action_items;
    if (actions && Array.isArray(actions) && actions.length > 0) {
      extrasHtml += `<div class="policy-extra-section"><div class="policy-extra-title">行动建议</div>`;
      extrasHtml += actions.map((action: string) => `<div class="policy-action">${action}</div>`).join("");
      extrasHtml += `</div>`;
    }
  }

  return `<div class="policy-list">${items}</div>${extrasHtml}`;
}

/**
 * 生成完整 HTML 报告
 */
export async function generateHtmlReport(results: SimulationResult, outputPath: string): Promise<void> {
  const d3 = await initD3();

  const { simulation, equilibrium, deterrence_metrics, policy_recommendations } = results;
  const { statistics } = simulation;

  const lineData = buildDeterrenceLineData(results);
  const pieData = buildStrategyPieData(statistics);
  const summaryCards = buildSummaryCards(statistics, deterrence_metrics, equilibrium);
  const lineChartSvg = renderDeterrenceLineChart(d3, lineData);
  const pieChartSvg = renderStrategyPieChart(d3, pieData);
  const barChartSvg = renderDeterrenceBarChart(d3, equilibrium);
  const policyHtml = renderPolicyRecommendations(policy_recommendations);

  const summaryCardsHtml = summaryCards
    .map(
      (card) => `
    <div class="summary-card${card.highlight ? " highlight" : ""}">
      <div class="card-title">${card.title}</div>
      <div class="card-value">${card.value}</div>
      ${card.subtitle ? `<div class="card-subtitle">${card.subtitle}</div>` : ""}
    </div>
  `
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>医保飞检威慑力博弈仿真报告</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, "Microsoft YaHei", "Segoe UI", Roboto, sans-serif; background: #f5f7fa; color: #333; line-height: 1.6; }
    .container { max-width: 1100px; margin: 0 auto; padding: 20px; }

    /* Header */
    .report-header { background: linear-gradient(135deg, #1a5276, #2980b9); color: #fff; padding: 30px; border-radius: 12px; margin-bottom: 24px; }
    .report-header h1 { font-size: 24px; margin-bottom: 8px; }
    .report-header p { opacity: 0.85; font-size: 14px; }
    .report-meta { display: flex; gap: 20px; margin-top: 12px; font-size: 12px; opacity: 0.8; }

    /* Summary cards */
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .summary-card { background: #fff; border-radius: 10px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); transition: transform 0.2s; }
    .summary-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
    .summary-card.highlight { background: linear-gradient(135deg, #27ae60, #2ecc71); color: #fff; }
    .summary-card.highlight .card-subtitle { color: rgba(255,255,255,0.8); }
    .card-title { font-size: 12px; color: #888; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary-card.highlight .card-title { color: rgba(255,255,255,0.75); }
    .card-value { font-size: 22px; font-weight: 700; color: #2c3e50; }
    .summary-card.highlight .card-value { color: #fff; }
    .card-subtitle { font-size: 11px; color: #aaa; margin-top: 4px; }
    .summary-card.highlight .card-subtitle { color: rgba(255,255,255,0.75); }

    /* Sections */
    .section { background: #fff; border-radius: 10px; padding: 24px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .section-title { font-size: 16px; font-weight: 600; color: #2c3e50; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #ecf0f1; display: flex; align-items: center; gap: 8px; }
    .section-title::before { content: ""; width: 4px; height: 18px; background: #2980b9; border-radius: 2px; }

    /* Charts */
    .chart-container { display: flex; justify-content: center; flex-wrap: wrap; gap: 20px; }
    .chart-wrapper { text-align: center; }
    .chart-title { font-size: 13px; color: #666; margin-bottom: 10px; font-weight: 500; }
    .chart-empty { color: #aaa; font-size: 13px; padding: 40px; text-align: center; }

    /* Policy recommendations */
    .policy-list { display: flex; flex-direction: column; gap: 12px; }
    .policy-item { background: #f8f9fa; border-left: 4px solid #2980b9; padding: 14px 16px; border-radius: 0 8px 8px 0; }
    .policy-type { font-size: 12px; font-weight: 600; color: #2980b9; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
    .policy-desc { font-size: 14px; color: #2c3e50; margin-bottom: 6px; }
    .policy-impact { font-size: 12px; color: #27ae60; margin-bottom: 4px; }
    .policy-confidence { font-size: 11px; color: #888; }
    .confidence-bar { display: inline-block; width: 60px; height: 6px; background: #ecf0f1; border-radius: 3px; vertical-align: middle; margin-right: 4px; }
    .confidence-fill { display: inline-block; height: 100%; background: #27ae60; border-radius: 3px; }
    .policy-empty { color: #aaa; font-size: 13px; text-align: center; padding: 20px; }
    .policy-range { font-size: 12px; color: #8e44ad; margin-top: 4px; }
    .policy-text-format { background: #f8f9fa; border-radius: 8px; padding: 16px 20px; font-size: 13px; line-height: 1.8; }
    .policy-section-title { font-size: 14px; font-weight: 600; color: #1a5276; margin: 10px 0 6px; }
    .policy-line { color: #2c3e50; padding: 2px 0; }
    .policy-extra-section { margin-top: 16px; background: #fff; border-radius: 8px; padding: 14px 16px; border: 1px solid #ecf0f1; }
    .policy-extra-title { font-size: 13px; font-weight: 600; color: #2980b9; margin-bottom: 8px; }
    .policy-insight { font-size: 13px; color: #555; padding: 4px 0 4px 12px; border-left: 3px solid #27ae60; margin-bottom: 6px; }
    .policy-action { font-size: 13px; color: #555; padding: 4px 0 4px 12px; border-left: 3px solid #e67e22; margin-bottom: 6px; }

    /* Footer */
    .report-footer { text-align: center; padding: 20px; color: #aaa; font-size: 11px; }

    /* Responsive */
    @media (max-width: 768px) {
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
      .chart-container { flex-direction: column; align-items: center; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="report-header">
      <h1>医保飞行检查威慑力博弈仿真报告</h1>
      <p>基于蒙特卡洛仿真与博弈论均衡分析，评估随机飞检 vs 全量智能审核的长期威慑效果</p>
      <div class="report-meta">
        <span>仿真轮次: ${(simulation as any).n_rounds || results.n_rounds}</span>
        <span>医院数量: ${(simulation as any).n_hospitals || results.n_hospitals}</span>
        <span>均衡稳定性: ${equilibrium.stability_score.toFixed(3)}</span>
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="summary-grid">
      ${summaryCardsHtml}
    </div>

    <!-- Deterrence Line Chart -->
    <div class="section">
      <div class="section-title">威慑效果时序变化</div>
      <div class="chart-container">
        <div class="chart-wrapper">
          <div class="chart-title">违规率与检测率随仿真推进的变化趋势</div>
          ${lineChartSvg}
        </div>
      </div>
    </div>

    <!-- Strategy Distribution Pie Chart + Equilibrium Bar Chart -->
    <div class="section">
      <div class="section-title">策略分布与均衡分析</div>
      <div class="chart-container">
        <div class="chart-wrapper">
          <div class="chart-title">医院策略分布（仿真末期）</div>
          ${pieChartSvg}
        </div>
        <div class="chart-wrapper">
          <div class="chart-title">各策略组合检测率与均衡权重</div>
          ${barChartSvg}
        </div>
      </div>
    </div>

    <!-- Policy Recommendations -->
    <div class="section">
      <div class="section-title">政策建议</div>
      ${policyHtml}
    </div>

    <!-- Footer -->
    <div class="report-footer">
      由 insurance-inspection-game-simulator 自动生成 | 医保飞检威慑力博弈仿真系统
    </div>
  </div>
</body>
</html>`;

  writeFileSync(resolve(outputPath), html, "utf-8");
}

/**
 * 生成敏感性分析 tornado chart SVG
 */
function renderTornadoChart(d3: any, data: SensitivityTornadoItem[]): string {
  if (data.length === 0) return "<p class='chart-empty'>无敏感性分析数据</p>";

  const margin = { top: 30, right: 120, bottom: 30, left: 160 };
  const width = 700 - margin.left - margin.right;
  const height = Math.max(data.length * 50, 200) - margin.top - margin.bottom;

  const svg = d3.create("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const paramNames = data.map((d: any) => d.param_name);
  const xScale = d3.scaleLinear()
    .domain([0, d3.max(data, (d: any) => Math.max(Math.abs(d.min_output - d.baseline_output), Math.abs(d.max_output - d.baseline_output))) || 1])
    .range([0, width]);
  const yScale = d3.scaleBand().domain(paramNames).range([0, height]).padding(0.3);

  // Grid
  g.append("g")
    .call(d3.axisTop(xScale).ticks(5).tickSize(-height).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  g.append("g")
    .call(d3.axisLeft(yScale))
    .selectAll("text")
    .attr("font-size", "11px");

  // X axis
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5).tickFormat((d: any) => `${Number(d).toFixed(2)}`))
    .selectAll("text")
    .attr("font-size", "10px");

  // Baseline reference line
  g.append("line")
    .attr("x1", xScale(0))
    .attr("x2", xScale(0))
    .attr("y1", 0)
    .attr("y2", height)
    .attr("stroke", "#666")
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "4,2");

  // Bars - showing impact range
  data.forEach((d: any, i: number) => {
    const y = yScale(d.param_name) || 0;
    const barHeight = yScale.bandwidth();
    const baselineX = xScale(0);
    const minX = xScale(Math.abs(d.min_output - d.baseline_output));
    const maxX = xScale(Math.abs(d.max_output - d.baseline_output));
    const isPositive = d.direction === "positive";
    const color = isPositive ? "#e74c3c" : "#27ae60";

    // Draw bar from baseline to impact point
    const barWidth = Math.max(minX, maxX);
    const barX = baselineX - barWidth / 2;
    g.append("rect")
      .attr("x", barX)
      .attr("y", y + barHeight * 0.2)
      .attr("width", barWidth)
      .attr("height", barHeight * 0.6)
      .attr("fill", color)
      .attr("opacity", 0.7)
      .attr("rx", 4);

    // Impact score label
    g.append("text")
      .attr("x", barX + barWidth + 5)
      .attr("y", y + barHeight / 2)
      .attr("dominant-baseline", "middle")
      .attr("font-size", "10px")
      .attr("fill", "#666")
      .text(`${d.impact_score.toFixed(3)}`);
  });

  // Legend
  const legend = svg.append("g").attr("transform", `translate(${width - 60}, ${margin.top - 20})`);
  legend.append("rect").attr("x", 0).attr("y", 0).attr("width", 12).attr("height", 12).attr("fill", "#e74c3c").attr("opacity", 0.7);
  legend.append("text").attr("x", 16).attr("y", 10).attr("font-size", "10px").attr("fill", "#333").text("正向影响");
  legend.append("rect").attr("x", 0).attr("y", 16).attr("width", 12).attr("height", 12).attr("fill", "#27ae60").attr("opacity", 0.7);
  legend.append("text").attr("x", 16).attr("y", 26).attr("font-size", "10px").attr("fill", "#333").text("负向影响");

  return svg.node()?.outerHTML || "";
}

/**
 * 多结果对比图表数据
 */
interface ComparisonBarData {
  label: string;
  deterrenceScore: number;
  violationReduction: number;
  detectionImprovement: number;
}

/**
 * 对比线图数据
 */
interface ComparisonLineData {
  label: string;
  rounds: number[];
  violationRates: number[];
  detectionRates: number[];
}

/**
 * 构建对比柱状图数据
 */
function buildComparisonBarData(results: Array<{ name: string; result: SimulationResult }>): ComparisonBarData[] {
  return results.map(({ name, result }) => ({
    label: name,
    deterrenceScore: result.deterrence_metrics.deterrence_effect_score,
    violationReduction: result.deterrence_metrics.violation_reduction,
    detectionImprovement: result.deterrence_metrics.detection_improvement,
  }));
}

/**
 * 构建对比线图数据
 */
function buildComparisonLineData(results: Array<{ name: string; result: SimulationResult }>): ComparisonLineData[] {
  return results.map(({ name, result }) => {
    const rounds: any[] = result.simulation.rounds || [];
    return {
      label: name,
      rounds: rounds.map((r) => r.round),
      violationRates: rounds.map((r) => r.avg_violation_level ?? r.average_violation_rate ?? 0),
      detectionRates: rounds.map((r) => r.detection_rate ?? r.average_detection_rate ?? 0),
    };
  });
}

/**
 * 渲染对比柱状图 SVG
 */
function renderComparisonBarChart(d3: any, data: ComparisonBarData[]): string {
  if (data.length === 0) return "<p class='chart-empty'>无数据</p>";

  const margin = { top: 30, right: 20, bottom: 60, left: 60 };
  const width = 700 - margin.left - margin.right;
  const height = 280 - margin.top - margin.bottom;

  const svg = d3.create("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const labels = data.map((d) => d.label);
  const xScale = d3.scaleBand().domain(labels).range([0, width]).padding(0.3);
  const yScale = d3.scaleLinear().domain([0, 1]).range([height, 0]);

  // Grid
  g.append("g")
    .call(d3.axisTop(yScale).ticks(5).tickSize(-width).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  g.append("g")
    .call(d3.axisLeft(yScale).ticks(5).tickFormat((d: any) => `${(Number(d) * 100).toFixed(0)}%`))
    .selectAll("text")
    .attr("font-size", "10px");

  // X axis
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale))
    .selectAll("text")
    .attr("font-size", "9px")
    .attr("transform", "rotate(-20)")
    .attr("text-anchor", "end");

  // Y axis label
  g.append("text")
    .attr("transform", "rotate(-90)")
    .attr("y", -45)
    .attr("x", -height / 2)
    .attr("text-anchor", "middle")
    .attr("font-size", "11px")
    .attr("fill", "#666")
    .text("比率");

  const metrics = [
    { key: "deterrenceScore" as const, label: "威慑得分", color: "#2980b9" },
    { key: "violationReduction" as const, label: "违规降幅", color: "#e74c3c" },
    { key: "detectionImprovement" as const, label: "检测提升", color: "#27ae60" },
  ];

  const groupWidth = xScale.bandwidth() / metrics.length;

  metrics.forEach((metric) => {
    g.selectAll(`.bar-${metric.key}`)
      .data(data)
      .enter()
      .append("rect")
      .attr("class", `bar-${metric.key}`)
      .attr("x", (d: any, i: number) => (xScale(d.label) || 0) + metrics.indexOf(metric) * groupWidth)
      .attr("y", (d: any) => yScale(d[metric.key]))
      .attr("width", groupWidth - 2)
      .attr("height", (d: any) => height - yScale(d[metric.key]))
      .attr("fill", metric.color)
      .attr("opacity", 0.85)
      .attr("rx", 3)
      .append("title")
      .text((d: any) => `${metric.label}: ${(d[metric.key] * 100).toFixed(1)}%`);
  });

  // Legend
  const legendX = width - 120;
  const legend = svg.append("g").attr("transform", `translate(${legendX}, ${margin.top - 25})`);
  metrics.forEach((metric, i) => {
    const lg = legend.append("g").attr("transform", `translate(${i * 90}, 0)`);
    lg.append("rect").attr("width", 10).attr("height", 10).attr("fill", metric.color).attr("opacity", 0.85).attr("rx", 2);
    lg.append("text").attr("x", 14).attr("y", 9).attr("font-size", "10px").attr("fill", "#333").text(metric.label);
  });

  return svg.node()?.outerHTML || "";
}

/**
 * 渲染对比线图 SVG
 */
function renderComparisonLineChart(d3: any, data: ComparisonLineData[]): string {
  if (data.length === 0) return "<p class='chart-empty'>无数据</p>";

  const margin = { top: 20, right: 100, bottom: 40, left: 60 };
  const width = 700 - margin.left - margin.right;
  const height = 280 - margin.top - margin.bottom;

  const svg = d3.create("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("style", "max-width: 100%; height: auto;");

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const allRounds = data.flatMap((d) => d.rounds);
  const xScale = d3.scaleLinear().domain(d3.extent(allRounds) as [number, number]).range([0, width]);
  const yScale = d3.scaleLinear().domain([0, 1]).range([height, 0]);

  // Grid
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5).tickSize(-height).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  g.append("g")
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-width).tickFormat(() => ""))
    .selectAll("line")
    .attr("stroke", "#e0e0e0")
    .attr("stroke-dasharray", "2,2");

  // Axes
  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(xScale).ticks(5))
    .selectAll("text")
    .attr("font-size", "10px");

  g.append("g")
    .call(d3.axisLeft(yScale).ticks(5).tickFormat((d: any) => `${(Number(d) * 100).toFixed(0)}%`))
    .selectAll("text")
    .attr("font-size", "10px");

  g.append("text")
    .attr("transform", "rotate(-90)")
    .attr("y", -45)
    .attr("x", -height / 2)
    .attr("text-anchor", "middle")
    .attr("font-size", "11px")
    .attr("fill", "#666")
    .text("比率");

  g.append("text")
    .attr("y", height + 35)
    .attr("x", width / 2)
    .attr("text-anchor", "middle")
    .attr("font-size", "11px")
    .attr("fill", "#666")
    .text("仿真轮次");

  const colors = ["#2980b9", "#e74c3c", "#27ae60", "#8e44ad", "#f39c12", "#1abc9c", "#34495e", "#e67e22"];

  data.forEach((series, idx) => {
    if (series.rounds.length === 0) return;
    const color = colors[idx % colors.length];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lineV = (d3.line as any)()
      .x((_: any, i: number) => xScale(series.rounds[i]))
      .y((v: number) => yScale(v))
      .curve(d3.curveMonotoneX);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lineD = (d3.line as any)()
      .x((_: any, i: number) => xScale(series.rounds[i]))
      .y((v: number) => yScale(v))
      .curve(d3.curveMonotoneX);

    // Violation rate
    g.append("path")
      .datum(series.violationRates)
      .attr("fill", "none")
      .attr("stroke", color)
      .attr("stroke-width", 1.8)
      .attr("stroke-dasharray", "5,3")
      .attr("d", lineV);

    // Detection rate
    g.append("path")
      .datum(series.detectionRates)
      .attr("fill", "none")
      .attr("stroke", color)
      .attr("stroke-width", 1.8)
      .attr("d", lineD);
  });

  // Legend
  const legend = svg.append("g").attr("transform", `translate(${width - 80}, ${margin.top})`);
  data.forEach((series, idx) => {
    const color = colors[idx % colors.length];
    const lg = legend.append("g").attr("transform", `translate(0, ${idx * 20})`);
    lg.append("rect").attr("width", 14).attr("height", 3).attr("fill", color);
    lg.append("text").attr("x", 18).attr("y", 4).attr("font-size", "10px").attr("fill", "#333").text(series.label.substring(0, 12));
  });

  return svg.node()?.outerHTML || "";
}

/**
 * 生成对比报告 HTML
 */
export async function generateComparisonReport(
  results: Array<{ name: string; result: SimulationResult }>,
  outputPath: string
): Promise<void> {
  const d3 = await initD3();

  const barData = buildComparisonBarData(results);
  const lineData = buildComparisonLineData(results);
  const barChartSvg = renderComparisonBarChart(d3, barData);
  const lineChartSvg = renderComparisonLineChart(d3, lineData);

  // Build comparison table rows
  const tableRows = results
    .map(({ name, result }) => {
      const { deterrence_metrics, equilibrium } = result;
      return `
      <tr>
        <td class="config-name">${name}</td>
        <td>${deterrence_metrics.deterrence_effect_score.toFixed(3)}</td>
        <td>${(deterrence_metrics.violation_reduction * 100).toFixed(1)}%</td>
        <td>${(deterrence_metrics.detection_improvement * 100).toFixed(1)}%</td>
        <td>${equilibrium.recommended_regulator_strategy}</td>
        <td>${equilibrium.stability_score.toFixed(3)}</td>
      </tr>
    `;
    })
    .join("");

  // Find best and worst by deterrence score
  const sorted = [...results].sort(
    (a, b) => b.result.deterrence_metrics.deterrence_effect_score - a.result.deterrence_metrics.deterrence_effect_score
  );
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>仿真结果对比报告 - 医保飞检博弈仿真</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, "Microsoft YaHei", "Segoe UI", Roboto, sans-serif; background: #f5f7fa; color: #333; line-height: 1.6; }
    .container { max-width: 1100px; margin: 0 auto; padding: 20px; }

    .report-header { background: linear-gradient(135deg, #1a5276, #2980b9); color: #fff; padding: 30px; border-radius: 12px; margin-bottom: 24px; }
    .report-header h1 { font-size: 24px; margin-bottom: 8px; }
    .report-header p { opacity: 0.85; font-size: 14px; }
    .report-meta { display: flex; gap: 20px; margin-top: 12px; font-size: 12px; opacity: 0.8; }

    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .summary-card { background: #fff; border-radius: 10px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .summary-card.highlight { background: linear-gradient(135deg, #27ae60, #2ecc71); color: #fff; }
    .card-title { font-size: 12px; color: #888; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary-card.highlight .card-title { color: rgba(255,255,255,0.75); }
    .card-value { font-size: 22px; font-weight: 700; color: #2c3e50; }
    .summary-card.highlight .card-value { color: #fff; }
    .card-subtitle { font-size: 11px; color: #aaa; margin-top: 4px; }
    .summary-card.highlight .card-subtitle { color: rgba(255,255,255,0.75); }

    .section { background: #fff; border-radius: 10px; padding: 24px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .section-title { font-size: 16px; font-weight: 600; color: #2c3e50; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #ecf0f1; display: flex; align-items: center; gap: 8px; }
    .section-title::before { content: ""; width: 4px; height: 18px; background: #2980b9; border-radius: 2px; }

    .chart-container { display: flex; justify-content: center; flex-wrap: wrap; gap: 20px; }
    .chart-wrapper { text-align: center; }
    .chart-title { font-size: 13px; color: #666; margin-bottom: 10px; font-weight: 500; }
    .chart-empty { color: #aaa; font-size: 13px; padding: 40px; text-align: center; }

    .comparison-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .comparison-table th, .comparison-table td { padding: 12px 14px; text-align: center; border-bottom: 1px solid #ecf0f1; }
    .comparison-table th { background: #f8f9fa; font-weight: 600; color: #555; }
    .comparison-table tr:hover { background: #f8f9fa; }
    .config-name { font-weight: 600; color: #2980b9; text-align: left; }
    .best-row { background: #eafaf1 !important; }
    .worst-row { background: #fdf2f2 !important; }

    .legend-note { font-size: 11px; color: #888; text-align: center; margin-top: 8px; }

    .report-footer { text-align: center; padding: 20px; color: #aaa; font-size: 11px; }

    @media (max-width: 768px) {
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
      .chart-container { flex-direction: column; align-items: center; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="report-header">
      <h1>仿真结果对比报告</h1>
      <p>多组参数配置仿真结果横向对比，分析不同策略组合的效果差异</p>
      <div class="report-meta">
        <span>配置组数: ${results.length}</span>
        <span>生成时间: ${new Date().toLocaleString("zh-CN")}</span>
      </div>
    </div>

    <div class="summary-grid">
      <div class="summary-card highlight">
        <div class="card-title">最优配置</div>
        <div class="card-value">${best.name}</div>
        <div class="card-subtitle">威慑得分 ${best.result.deterrence_metrics.deterrence_effect_score.toFixed(3)}</div>
      </div>
      <div class="summary-card">
        <div class="card-title">待改进配置</div>
        <div class="card-value">${worst.name}</div>
        <div class="card-subtitle">威慑得分 ${worst.result.deterrence_metrics.deterrence_effect_score.toFixed(3)}</div>
      </div>
      <div class="summary-card">
        <div class="card-title">平均威慑得分</div>
        <div class="card-value">${(results.reduce((s, r) => s + r.result.deterrence_metrics.deterrence_effect_score, 0) / results.length).toFixed(3)}</div>
        <div class="card-subtitle">所有配置均值</div>
      </div>
      <div class="summary-card">
        <div class="card-title">推荐策略</div>
        <div class="card-value">${best.result.equilibrium.recommended_regulator_strategy}</div>
        <div class="card-subtitle">由最优配置给出</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">关键指标对比</div>
      <table class="comparison-table">
        <thead>
          <tr>
            <th>配置名称</th>
            <th>威慑得分</th>
            <th>违规降幅</th>
            <th>检测提升</th>
            <th>推荐监管策略</th>
            <th>均衡稳定得分</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
      <p class="legend-note">绿色背景 = 最优配置，红色背景 = 待改进配置</p>
    </div>

    <div class="section">
      <div class="section-title">指标对比柱状图</div>
      <div class="chart-container">
        <div class="chart-wrapper">
          <div class="chart-title">各配置关键指标横向对比（威慑得分 / 违规降幅 / 检测提升）</div>
          ${barChartSvg}
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">时序趋势对比</div>
      <div class="chart-container">
        <div class="chart-wrapper">
          <div class="chart-title">各配置违规率（虚线）与检测率（实线）随仿真推进的变化</div>
          ${lineChartSvg}
        </div>
      </div>
      <p class="legend-note">每种颜色代表一组配置；虚线为违规率，实线为检测率</p>
    </div>

    <div class="report-footer">
      由 insurance-inspection-game-simulator 自动生成 | 仿真结果对比报告
    </div>
  </div>
</body>
</html>`;

  writeFileSync(resolve(outputPath), html, "utf-8");
}

/**
 * 生成敏感性分析 HTML 报告
 */
export async function generateSensitivityReport(results: SensitivityResult, outputPath: string): Promise<void> {
  const d3 = await initD3();

  const { tornado_chart, key_findings, baseline_output, output_metric } = results;

  const tornadoSvg = renderTornadoChart(d3, tornado_chart);
  const keyFindingsHtml =
    key_findings.length > 0
      ? key_findings.map((f: string) => `<li class="finding-item">${f}</li>`).join("")
      : "<li class='finding-empty'>暂无关键发现</li>";

  const configItems = Object.entries(results.analysis_config?.param_ranges || {})
    .map(
      ([name, range]: [string, any]) =>
        `<tr><td class="param-name">${name}</td><td>${range[0]} ~ ${range[1]} (step: ${range[2]})</td></tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>敏感性分析报告 - 医保飞检博弈仿真</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, "Microsoft YaHei", "Segoe UI", Roboto, sans-serif; background: #f5f7fa; color: #333; line-height: 1.6; }
    .container { max-width: 1100px; margin: 0 auto; padding: 20px; }

    /* Header */
    .report-header { background: linear-gradient(135deg, #8e44ad, #9b59b6); color: #fff; padding: 30px; border-radius: 12px; margin-bottom: 24px; }
    .report-header h1 { font-size: 24px; margin-bottom: 8px; }
    .report-header p { opacity: 0.85; font-size: 14px; }
    .report-meta { display: flex; gap: 20px; margin-top: 12px; font-size: 12px; opacity: 0.8; }

    /* Sections */
    .section { background: #fff; border-radius: 10px; padding: 24px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .section-title { font-size: 16px; font-weight: 600; color: #2c3e50; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #ecf0f1; display: flex; align-items: center; gap: 8px; }
    .section-title::before { content: ""; width: 4px; height: 18px; background: #9b59b6; border-radius: 2px; }

    /* Summary stats */
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .stat-card { background: #f8f9fa; border-radius: 8px; padding: 16px; text-align: center; }
    .stat-value { font-size: 24px; font-weight: 700; color: #9b59b6; }
    .stat-label { font-size: 12px; color: #888; margin-top: 4px; }

    /* Chart */
    .chart-container { display: flex; justify-content: center; flex-wrap: wrap; gap: 20px; }
    .chart-wrapper { text-align: center; }
    .chart-title { font-size: 13px; color: #666; margin-bottom: 10px; font-weight: 500; }
    .chart-empty { color: #aaa; font-size: 13px; padding: 40px; text-align: center; }

    /* Key findings */
    .findings-list { list-style: none; }
    .finding-item { background: #f8f9fa; border-left: 4px solid #9b59b6; padding: 12px 16px; margin-bottom: 10px; border-radius: 0 6px 6px 0; font-size: 14px; }
    .finding-empty { color: #aaa; font-size: 13px; text-align: center; padding: 20px; }

    /* Config table */
    .config-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .config-table th, .config-table td { padding: 10px 12px; text-align: left; border-bottom: 1px solid #ecf0f1; }
    .config-table th { background: #f8f9fa; font-weight: 600; color: #555; }
    .param-name { font-family: "Consolas", "Monaco", monospace; color: #8e44ad; }

    /* Footer */
    .report-footer { text-align: center; padding: 20px; color: #aaa; font-size: 11px; }

    @media (max-width: 768px) {
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
      .chart-container { flex-direction: column; align-items: center; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="report-header">
      <h1>敏感性分析报告</h1>
      <p>分析关键参数变化对仿真结果的影响程度，识别政策调整的关键杠杆点</p>
      <div class="report-meta">
        <span>输出指标: ${output_metric}</span>
        <span>基准输出: ${baseline_output !== null ? baseline_output.toFixed(4) : "N/A"}</span>
        <span>参数数量: ${tornado_chart.length}</span>
      </div>
    </div>

    <!-- Summary Stats -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">${tornado_chart.length}</div>
        <div class="stat-label">分析参数数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${tornado_chart.filter((t: any) => t.impact_score > 0.3).length}</div>
        <div class="stat-label">高敏感性参数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${tornado_chart.length > 0 ? tornado_chart[0].param_name : "N/A"}</div>
        <div class="stat-label">影响最大参数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${key_findings.length}</div>
        <div class="stat-label">关键发现</div>
      </div>
    </div>

    <!-- Tornado Chart -->
    <div class="section">
      <div class="section-title">参数影响程度排序 (Tornado Chart)</div>
      <div class="chart-container">
        <div class="chart-wrapper">
          <div class="chart-title">各参数对「${output_metric}」的影响程度（按影响分数降序排列）</div>
          ${tornadoSvg}
        </div>
      </div>
    </div>

    <!-- Key Findings -->
    <div class="section">
      <div class="section-title">关键发现</div>
      <ul class="findings-list">
        ${keyFindingsHtml}
      </ul>
    </div>

    <!-- Analysis Config -->
    <div class="section">
      <div class="section-title">分析配置</div>
      <table class="config-table">
        <tr>
          <th>参数名称</th>
          <th>扫描范围 (最小值 ~ 最大值, 步长)</th>
        </tr>
        ${configItems}
      </table>
    </div>

    <!-- Footer -->
    <div class="report-footer">
      由 insurance-inspection-game-simulator 自动生成 | 敏感性分析模块
    </div>
  </div>
</body>
</html>`;

  writeFileSync(resolve(outputPath), html, "utf-8");
}
