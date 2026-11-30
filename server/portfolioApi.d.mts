import type { IncomingMessage, ServerResponse } from 'node:http';

export function handlePortfolioApi(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean>;
