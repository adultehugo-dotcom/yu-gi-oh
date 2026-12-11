import { CardDefinition } from './types';

export interface SemanticMatchResult {
  cardId: string;
  similarity: number; // -1..1 raw cosine
  matchPercent: number; // 0..100 display score
}

/**
 * Computes exact cosine similarity between two equal-length embedding vectors.
 * Returns 0 for empty, mismatched, or zero-magnitude vectors.
 */
export function cosineSimilarity(vecA: readonly number[], vecB: readonly number[]): number {
  if (vecA.length === 0 || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (!Number.isFinite(denom) || denom <= 1e-12) return 0;
  return Math.max(-1, Math.min(1, dot / denom));
}

/**
 * Converts a raw cosine similarity from gemini-embedding-2 into an intuitive 0-99% match score
 * calibrated for cross-lingual/multimodal card retrieval.
 */
export function similarityToMatchPercent(similarity: number): number {
  if (!Number.isFinite(similarity)) return 0;
  // Embeddings typically cluster in [0.35, 0.88] for relevant matches
  const normalized = (similarity - 0.22) / (0.86 - 0.22);
  const clamped = Math.max(0.05, Math.min(0.99, normalized));
  return Math.round(clamped * 100);
}

/**
 * Ranks candidate embedding vectors against a query embedding vector by descending cosine similarity.
 */
export function rankEmbeddingsBySimilarity(
  queryVector: readonly number[],
  candidates: ReadonlyArray<{ id: string; vector: readonly number[] }>,
  options?: { topK?: number; excludeIds?: ReadonlySet<string> }
): SemanticMatchResult[] {
  const topK = options?.topK ?? 12;
  const exclude = options?.excludeIds;
  const scored: SemanticMatchResult[] = [];

  for (const item of candidates) {
    if (exclude && exclude.has(item.id)) continue;
    const similarity = cosineSimilarity(queryVector, item.vector);
    scored.push({
      cardId: item.id,
      similarity,
      matchPercent: similarityToMatchPercent(similarity),
    });
  }

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, topK);
}

/**
 * Builds a rich multilingual semantic descriptor for a Yu-Gi-Oh! card so gemini-embedding-2
 * captures archetype, lore, combat role, stats, rarity, and visual themes.
 */
export function buildCardSemanticDescriptor(card: CardDefinition): string {
  const stats =
    typeof card.atk === 'number' || typeof card.def === 'number'
      ? `ATK ${card.atk ?? 0} DEF ${card.def ?? 0}`
      : card.spellTrapSubType ?? '';
  const lv =
    typeof card.level === 'number'
      ? `Nv${card.level}`
      : typeof card.rank === 'number'
        ? `Rg${card.rank}`
        : typeof card.linkRating === 'number'
          ? `Link${card.linkRating}`
          : '';
  const effect = (card.effectText || card.loreText || '').replace(/\s+/g, ' ').slice(0, 110);
  const tags = [
    card.name,
    card.category,
    card.rarity,
    card.attribute,
    card.archetype || card.monsterType,
    card.eraTag,
    lv,
    stats,
    card.isEgyptianGod ? `Dieu Égyptien ${card.isEgyptianGod}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return effect ? `${tags} — ${effect}` : tags;
}

/**
 * Builds a concise tactical deck summary text used to embed an active deck
 * and retrieve semantically synergistic cards.
 */
export function buildDeckSynergyQuery(cards: readonly CardDefinition[]): string {
  if (cards.length === 0) {
    return 'Deck équilibré Yu-Gi-Oh Duel Monsters dragons, magiciens, cartes magies et pièges défensifs';
  }
  const attrCounts = new Map<string, number>();
  const archCounts = new Map<string, number>();
  const aceNames: string[] = [];

  for (const c of cards) {
    if (c.attribute) attrCounts.set(c.attribute, (attrCounts.get(c.attribute) ?? 0) + 1);
    const arch = c.archetype || c.monsterType;
    if (arch) archCounts.set(arch, (archCounts.get(arch) ?? 0) + 1);
    if ((c.atk ?? 0) >= 2400 || c.isAceMonster || c.isEgyptianGod) {
      if (!aceNames.includes(c.name)) aceNames.push(c.name);
    }
  }

  const topAttrs = [...attrCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k)
    .join(', ');
  const topArchs = [...archCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k)
    .join(', ');

  return `Deck Yu-Gi-Oh composé de ${cards.length} cartes. Cartes maîtresses : ${aceNames.slice(0, 5).join(', ') || 'Polyvalent'}. Attributs dominants : ${topAttrs || 'Mixte'}. Archétypes : ${topArchs || 'Classique'}. Recherche des cartes synergiques de soutien, monstres rapides, magies de combo et pièges complémentaires.`;
}
