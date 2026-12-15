export function publicSupport(
  env: NodeJS.ProcessEnv,
  desktop?: boolean,
): Partial<typeof import('../packages/shared/support').destination>;
