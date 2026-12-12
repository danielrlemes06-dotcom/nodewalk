import { bfsAlgorithm } from './bfs'
import { dfsAlgorithm } from './dfs'
import type { AlgorithmDefinition } from './types'

/** Lista de algoritmos disponíveis na interface. */
export const algorithms: AlgorithmDefinition[] = [bfsAlgorithm, dfsAlgorithm]

export function getAlgorithmById(id: string): AlgorithmDefinition | undefined {
  return algorithms.find((algorithm) => algorithm.id === id)
}

export type { AlgorithmDefinition, AlgorithmRequirements, AlgorithmRunOptions } from './types'
export { validateAlgorithmRequirements } from './validateRequirements'
export type { AlgorithmValidationResult } from './validateRequirements'
