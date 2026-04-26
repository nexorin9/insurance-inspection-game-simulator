/**
 * param_prompts.ts - 交互式参数设置
 *
 * 提供交互式问答方式设置仿真参数，
 * 用于 --interactive 模式下的参数配置。
 */

import * as readline from "readline";

/**
 * 创建 readline 接口
 */
function createRL(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

/**
 * 异步问答函数
 */
function askQuestion(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

/**
 * 验证数字输入
 */
function validateNumber(value: string, defaultValue: number, min: number, max: number): number {
  if (!value.trim()) {
    return defaultValue;
  }
  const num = parseInt(value, 10);
  if (isNaN(num) || num < min || num > max) {
    return defaultValue;
  }
  return num;
}

/**
 * 显示交互式参数设置
 */
export interface SimulationParams {
  rounds: number;
  nHospitals: number;
  paramFile?: string;
  seed?: number;
}

/**
 * 交互式设置仿真参数
 */
export async function askSimulationParams(): Promise<SimulationParams> {
  const rl = createRL();

  try {
    console.log("\n=== 仿真参数设置 ===\n");

    // 仿真轮数
    const roundsAnswer = await askQuestion(rl, "仿真轮数 [1000] (50-10000): ");
    const rounds = validateNumber(roundsAnswer, 1000, 50, 10000);

    // 医院数量
    const hospitalsAnswer = await askQuestion(rl, "医院数量 [100] (10-1000): ");
    const nHospitals = validateNumber(hospitalsAnswer, 100, 10, 1000);

    // 参数文件（可选）
    const paramFileAnswer = await askQuestion(rl, "参数配置文件路径 (可选，直接回车跳过): ");
    const paramFile = paramFileAnswer.trim() || undefined;

    // 随机种子（可选）
    const seedAnswer = await askQuestion(rl, "随机种子 (可选，直接回车使用随机种子): ");
    const seed = seedAnswer.trim() ? parseInt(seedAnswer.trim(), 10) : undefined;

    console.log("\n=== 参数设置完成 ===\n");

    return {
      rounds,
      nHospitals,
      paramFile,
      seed,
    };
  } finally {
    rl.close();
  }
}

/**
 * 显示参数摘要
 */
export function printParamsSummary(params: SimulationParams): void {
  console.log("仿真参数:");
  console.log(`  仿真轮数: ${params.rounds}`);
  console.log(`  医院数量: ${params.nHospitals}`);
  if (params.paramFile) {
    console.log(`  参数文件: ${params.paramFile}`);
  }
  if (params.seed !== undefined) {
    console.log(`  随机种子: ${params.seed}`);
  }
}
