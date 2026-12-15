import { similarity } from '../../../packages/shared/workspace';
import { library } from './library';
export async function searchNotes(query: string) {
  const notes = library({ action: 'list' });
  const terms = query.toLowerCase().split(/\s+/);
  const ranked = notes.map((n) => ({
    id: n.id,
    score: terms.filter((t) => (n.title + ' ' + n.text).toLowerCase().includes(t)).length / terms.length,
  }));
  const model = 'nomic-embed-text';
  const signal = AbortSignal.timeout(90000);
  async function request(path: string, input?: string[]) {
    const r = await fetch('http://127.0.0.1:11434/api/' + path, {
      signal,
      redirect: 'error',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input }),
    });
    if (!r.ok) throw Error();
    return await r.json();
  }
  try {
    const info = await request('show');
    if (info.remote_model || info.remote_host || !info.model_info?.['general.architecture']) throw Error();
    const vectors: number[][] = [];
    const input = [
      'search_query: ' + query,
      ...notes.map((n) => 'search_document: ' + n.title + ' ' + n.text.slice(0, 1200)),
    ];
    for (let i = 0; i < input.length; i += 16) {
      const { embeddings } = await request('embed', input.slice(i, i + 16));
      vectors.push(...embeddings);
    }
    if (vectors.length !== input.length) throw Error();
    const scores = ranked.map((n, i) => ({
      ...n,
      score: n.score * 0.35 + similarity(vectors[0], vectors[i + 1]),
    }));
    return {
      semantic: true,
      ids: scores
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((n) => n.id),
    };
  } catch {
    return {
      semantic: false,
      reason: signal.aborted
        ? 'The local embedding model took too long to respond. Retry when Ollama is ready.'
        : 'Check that Ollama is running and nomic-embed-text is installed locally.',
      ids: ranked
        .filter((n) => n.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((n) => n.id),
    };
  }
}
