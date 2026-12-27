// Hypothetical example shared by the introduction and the free simulation.
export const simulationExample = { prior: 0.1, positive: 5, negative: 0.2 } as const;

// Only the public teaching examples can set the initial probability via a link.
export function examplePrior(value: string) {
  return value === "1" ? 0.01 : value === "50" ? 0.5 : simulationExample.prior;
}
