import Exa from 'exa-js';

/**
 * Server-side Exa web search.
 *
 * This module lives beside the SSR entry on purpose: it reads EXA_API_KEY from
 * the Node process, so only the Express server in `src/server.ts` imports it and
 * the key never reaches the browser bundle.
 */

export interface WebSearchHit {
  title: string;
  url: string;
  publishedDate?: string;
  /** Query-relevant excerpts chosen by Exa for each result. */
  highlights: string[];
}

const DEFAULT_RESULTS = 5;
const MAX_RESULTS = 10;

let client: Exa | undefined;

export function isExaConfigured(): boolean {
  return Boolean(process.env['EXA_API_KEY']);
}

function getClient(): Exa {
  const apiKey = process.env['EXA_API_KEY'];
  if (!apiKey) {
    throw new Error(
      'EXA_API_KEY is not set. Add your Exa API key to the environment running the SSR server.',
    );
  }

  client ??= new Exa(apiKey);
  return client;
}

/** Search the web with Exa and return the top pages plus their highlights. */
export async function searchWeb(
  query: string,
  numResults: number = DEFAULT_RESULTS,
): Promise<WebSearchHit[]> {
  const limit = Math.min(Math.max(Math.trunc(numResults) || DEFAULT_RESULTS, 1), MAX_RESULTS);
  const response = await getClient().search(query, {
    type: 'auto',
    numResults: limit,
    contents: { highlights: true },
  });

  return response.results.map((result) => ({
    title: result.title ?? result.url,
    url: result.url,
    publishedDate: result.publishedDate,
    highlights: result.highlights ?? [],
  }));
}
