import { ALL_SUBJECTS } from '../data/subjects';
import { type FutureInput, type Consequence } from '../types';
import { classifySubjectsViaProxy } from './proxy';

export interface RelevantSubject {
  name: string;
  relevance: 'direct' | 'tangential';
  reason: string;
  relatedConsequenceIds: string[];
}

function preFilterSubjects(input: FutureInput, consequences: Consequence[]): string[] {
  const allText = [
    input.title,
    input.description,
    ...consequences.map(c => c.text),
  ].join(' ').toLowerCase();

  const stopWords = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her',
    'was', 'one', 'our', 'out', 'has', 'his', 'how', 'its', 'may', 'new', 'now',
    'old', 'see', 'way', 'who', 'did', 'get', 'let', 'say', 'she', 'too', 'use',
    'will', 'with', 'this', 'that', 'from', 'they', 'been', 'have', 'many', 'some',
    'them', 'than', 'each', 'make', 'like', 'into', 'over', 'such', 'more', 'also',
    'most', 'very', 'when', 'what', 'your', 'just', 'about', 'would', 'could',
    'should', 'their', 'which', 'there', 'these', 'other', 'being', 'where',
    'those', 'after', 'first', 'through', 'between', 'leading', 'significant',
    'major', 'including', 'potential', 'based', 'across', 'toward', 'while',
  ]);

  const words = allText
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !stopWords.has(w));

  const keywordSet = new Set(words);

  const scored = ALL_SUBJECTS.map(subject => {
    const subjectLower = subject.toLowerCase();
    const subjectWords = subjectLower.split(/[\s-]+/).filter(w => w.length >= 3);
    let score = 0;

    for (const w of subjectWords) {
      if (keywordSet.has(w)) score += 2;
    }

    if (allText.includes(subjectLower)) score += 5;

    for (const sw of subjectWords) {
      for (const kw of words) {
        if (sw !== kw && (sw.startsWith(kw) || kw.startsWith(sw)) && Math.min(sw.length, kw.length) >= 4) {
          score += 1;
        }
      }
    }

    return { name: subject, score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 300)
    .map(s => s.name);
}

/** Picks up to 300 subjects by keyword overlap with the scenario, then has the backend classify them. */
export async function findRelevantSubjects(
  input: FutureInput,
  consequences: Consequence[],
  onProgress?: (msg: string) => void,
): Promise<RelevantSubject[]> {
  onProgress?.('Pre-filtering subjects...');
  const candidates = preFilterSubjects(input, consequences);

  if (candidates.length === 0) {
    onProgress?.('No keyword matches, using AI to search broadly...');
  }

  onProgress?.(`Analyzing ${candidates.length} candidate subjects...`);

  return classifySubjectsViaProxy(input, consequences, candidates, onProgress);
}
