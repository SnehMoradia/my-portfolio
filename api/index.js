import { handlePortfolioApi } from '../server/portfolioApi.mjs';

export default async function handler(req, res) {
  const handled = await handlePortfolioApi(req, res);
  if (!handled && !res.writableEnded) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'API route not found.' }));
  }
}
