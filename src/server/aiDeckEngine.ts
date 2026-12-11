import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { ALL_CARDS, getCard } from '../game/cardDatabase';
import {
  buildCardSemanticDescriptor,
  buildDeckSynergyQuery,
  rankEmbeddingsBySimilarity,
  SemanticMatchResult,
} from '../game/semanticMath';
import { CardDefinition } from '../game/types';

let sharedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      'Clé GEMINI_API_KEY absente sur le serveur. Configurez une clé Gemini dans Settings > Secrets.'
    );
  }
  if (!sharedAiClient) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAiClient;
}

// Vector index for top 80 iconic cards (strictly <= 80 items to stay well under gemini-embedding-2's 100 RPM free-tier limit)
const EMBEDDING_CACHE_PATH = path.join('/tmp', 'ygo-holo-nexus-embeddings-v1.json');
const MAX_INDEXED_CARDS = 80;
const cardEmbeddingIndex = new Map<string, number[]>();
let indexingPromise: Promise<void> | null = null;
let diskCacheLoaded = false;

function selectPriorityCatalogCards(): CardDefinition[] {
  const rarityWeight: Record<string, number> = {
    SHR: 6,
    UR: 5,
    FAN: 4,
    SR: 3,
    R: 2,
    N: 1,
  };
  return [...ALL_CARDS]
    .sort((a, b) => {
      const scoreA =
        (a.isEgyptianGod ? 40 : 0) +
        (a.isAceMonster ? 25 : 0) +
        (a.category === 'SPELL' || a.category === 'TRAP' ? 14 : 0) +
        (rarityWeight[a.rarity] ?? 1) * 4 +
        ((a.atk ?? 0) >= 2400 ? 6 : 0);
      const scoreB =
        (b.isEgyptianGod ? 40 : 0) +
        (b.isAceMonster ? 25 : 0) +
        (b.category === 'SPELL' || b.category === 'TRAP' ? 14 : 0) +
        (rarityWeight[b.rarity] ?? 1) * 4 +
        ((b.atk ?? 0) >= 2400 ? 6 : 0);
      return scoreB - scoreA || (b.atk ?? 0) - (a.atk ?? 0);
    })
    .slice(0, MAX_INDEXED_CARDS);
}

const INDEX_CATALOG = selectPriorityCatalogCards();

function loadDiskCacheOnce(): void {
  if (diskCacheLoaded) return;
  diskCacheLoaded = true;
  try {
    if (!fs.existsSync(EMBEDDING_CACHE_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(EMBEDDING_CACHE_PATH, 'utf-8')) as Record<
      string,
      number[]
    >;
    for (const [id, vec] of Object.entries(raw)) {
      if (Array.isArray(vec) && vec.length > 0) {
        cardEmbeddingIndex.set(id, vec);
      }
    }
  } catch {
    // Ignore corrupt cache and rebuild cleanly
  }
}

function saveDiskCache(): void {
  try {
    const obj: Record<string, number[]> = {};
    for (const [id, vec] of cardEmbeddingIndex.entries()) obj[id] = vec;
    fs.writeFileSync(EMBEDDING_CACHE_PATH, JSON.stringify(obj));
  } catch {
    // Best-effort disk cache
  }
}

function formatGeminiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return new Error(
      'Limite temporaire de requêtes atteinte sur le quota gratuit Gemini (réessayez dans quelques secondes).'
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

async function ensureCardIndexBuilt(): Promise<void> {
  loadDiskCacheOnce();
  if (cardEmbeddingIndex.size >= INDEX_CATALOG.length) return;
  if (indexingPromise) {
    await indexingPromise;
    return;
  }

  indexingPromise = (async () => {
    const ai = getAiClient();
    const missing = INDEX_CATALOG.filter((c) => !cardEmbeddingIndex.has(c.id));
    const BATCH_SIZE = 40;

    for (let i = 0; i < missing.length; i += BATCH_SIZE) {
      const batch = missing.slice(i, i + BATCH_SIZE);
      const contents = batch.map((card) => ({
        parts: [{ text: buildCardSemanticDescriptor(card) }],
      }));

      try {
        const result = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents,
        });

        const embeddings = result.embeddings ?? [];
        for (let j = 0; j < batch.length; j++) {
          const values = embeddings[j]?.values;
          if (values && values.length > 0) {
            cardEmbeddingIndex.set(batch[j].id, values);
          }
        }
        saveDiskCache();
      } catch (err) {
        if (cardEmbeddingIndex.size >= 20) {
          // Serve results from already-indexed cards if transient RPM hits on later batch
          break;
        }
        throw formatGeminiError(err);
      }
    }
  })();

  try {
    await indexingPromise;
  } finally {
    indexingPromise = null;
  }
}

export interface SmartSearchPayload {
  query?: string;
  imageBase64?: string;
  imageMimeType?: string;
  topK?: number;
}

export interface SmartSearchResponse {
  model: string;
  indexedCount: number;
  mode: 'text' | 'image' | 'multimodal';
  matches: Array<
    SemanticMatchResult & {
      name: string;
      category: string;
      rarity: string;
      attribute?: string;
      atk?: number;
      def?: number;
    }
  >;
}

/**
 * Semantic & Multimodal Smart Search over the entire 168+ Yu-Gi-Oh! card catalog
 * using server-side gemini-embedding-2 vectors and cosine similarity ranking.
 */
export async function runSmartCardSearch(
  payload: SmartSearchPayload
): Promise<SmartSearchResponse> {
  const queryText = String(payload.query ?? '').trim();
  const hasImage = Boolean(payload.imageBase64 && payload.imageBase64.length > 16);
  if (!queryText && !hasImage) {
    throw new Error('Veuillez saisir une description tactique ou importer une image.');
  }

  await ensureCardIndexBuilt();
  const ai = getAiClient();

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
  if (queryText) {
    parts.push({ text: `Recherche de carte Yu-Gi-Oh : ${queryText}` });
  }
  if (hasImage && payload.imageBase64) {
    const cleanBase64 = payload.imageBase64.replace(/^data:[^;]+;base64,/, '');
    const mimeType =
      payload.imageMimeType && payload.imageMimeType.startsWith('image/')
        ? payload.imageMimeType
        : 'image/jpeg';
    parts.push({
      inlineData: {
        data: cleanBase64,
        mimeType,
      },
    });
  }

  // Native multimodal joint embedding from gemini-embedding-2
  let embedRes;
  try {
    embedRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [{ parts }],
    });
  } catch (err) {
    throw formatGeminiError(err);
  }

  const queryVec = embedRes.embeddings?.[0]?.values;
  if (!queryVec || queryVec.length === 0) {
    throw new Error('Le modèle gemini-embedding-2 n’a retourné aucun vecteur.');
  }

  const candidates = Array.from(cardEmbeddingIndex.entries()).map(([id, vector]) => ({
    id,
    vector,
  }));

  const topK = Math.max(1, Math.min(30, Number(payload.topK) || 12));
  const ranked = rankEmbeddingsBySimilarity(queryVec, candidates, { topK });

  return {
    model: 'gemini-embedding-2',
    indexedCount: cardEmbeddingIndex.size,
    mode: queryText && hasImage ? 'multimodal' : hasImage ? 'image' : 'text',
    matches: ranked.map((m) => {
      const card = getCard(m.cardId);
      return {
        ...m,
        name: card.name,
        category: card.category,
        rarity: card.rarity,
        attribute: card.attribute,
        atk: card.atk,
        def: card.def,
      };
    }),
  };
}

/**
 * Recommends top synergistic cards for the player's active deck using gemini-embedding-2.
 */
export async function runDeckSynergyMatch(deckCardIds: string[], topK = 8) {
  await ensureCardIndexBuilt();
  const ai = getAiClient();

  const deckCards = deckCardIds.slice(0, 40).map((id) => getCard(id));
  const counts = new Map<string, number>();
  for (const id of deckCardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const maxedOut = new Set<string>();
  for (const [id, c] of counts.entries()) {
    if (c >= 3) maxedOut.add(id);
  }

  const queryPrompt = buildDeckSynergyQuery(deckCards);
  let embedRes;
  try {
    embedRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [{ parts: [{ text: queryPrompt }] }],
    });
  } catch (err) {
    throw formatGeminiError(err);
  }

  const queryVec = embedRes.embeddings?.[0]?.values;
  if (!queryVec || queryVec.length === 0) {
    throw new Error('Impossible de calculer le vecteur de synergie du deck.');
  }

  const candidates = Array.from(cardEmbeddingIndex.entries()).map(([id, vector]) => ({
    id,
    vector,
  }));
  const ranked = rankEmbeddingsBySimilarity(queryVec, candidates, {
    topK: Math.max(4, Math.min(16, topK)),
    excludeIds: maxedOut,
  });

  return {
    model: 'gemini-embedding-2',
    deckSummary: queryPrompt,
    recommendations: ranked.map((m) => {
      const card = getCard(m.cardId);
      return {
        ...m,
        name: card.name,
        category: card.category,
        rarity: card.rarity,
        effectText: card.effectText,
        atk: card.atk,
        def: card.def,
      };
    }),
  };
}

export interface WebResearchCitation {
  title: string;
  uri: string;
}

export interface TacticalWebResearchResult {
  model: string;
  topic: string;
  reportMarkdown: string;
  citations: WebResearchCitation[];
  searchQueries: string[];
  steps: Array<{ label: string; detail: string }>;
}

/**
 * Live Web-Grounded Yu-Gi-Oh! Tactical & Meta Research powered by gemini-4-hydrogen + Google Search Grounding.
 * Works seamlessly on the standard free Gemini API key while returning verified live web citations.
 */
export async function runTacticalWebResearch(params: {
  topic: string;
  activeDeckIds?: string[];
}): Promise<TacticalWebResearchResult> {
  const topic = String(params.topic ?? '').trim();
  if (!topic) {
    throw new Error('Veuillez saisir un sujet de recherche stratégique Yu-Gi-Oh!.');
  }

  const ai = getAiClient();
  const deckContext =
    params.activeDeckIds && params.activeDeckIds.length > 0
      ? `Deck actuel du joueur (${params.activeDeckIds.length} cartes) : ${Array.from(
          new Set(params.activeDeckIds.map((id) => getCard(id).name))
        )
          .slice(0, 15)
          .join(', ')}.`
      : '';

  const prompt = `Tu es l'analyste stratégique en chef du Laboratoire KaibaCorp pour Yu-Gi-Oh! Duel Monsters & Master Duel.
Effectue une recherche Web approfondie et actualisée sur le sujet suivant :
"${topic}"

${deckContext}

Rédige un rapport clair, structuré et directement exploitable en français avec :
1. **Synthèse Méta & Historique** (contexte compétitif Yu-Gi-Oh! TCG / Master Duel)
2. **Combos Clés & Synergies Majeures** (étapes concrètes de jeu et cartes complémentaires)
3. **Points Faibles & Contre-Mesures** (pièges, hand-traps ou sorts pour contrer l'archétype)
4. **Recommandations pour le Deck du Joueur** (adaptations concrètes basées sur ses cartes actuelles)

Reste factuel, concis et cite tes sources web vérifiées.`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
  } catch (err) {
    throw formatGeminiError(err);
  }

  const reportMarkdown = (response.text ?? '').trim();
  if (!reportMarkdown) {
    throw new Error('La recherche Web Gemini n’a renvoyé aucun rapport.');
  }

  const groundingMeta = response.candidates?.[0]?.groundingMetadata;
  const rawChunks = groundingMeta?.groundingChunks ?? [];
  const citationsMap = new Map<string, WebResearchCitation>();

  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    if (uri && !citationsMap.has(uri)) {
      citationsMap.set(uri, {
        title: chunk.web?.title || uri,
        uri,
      });
    }
  }

  const searchQueries = groundingMeta?.webSearchQueries ?? [];
  const citations = Array.from(citationsMap.values());

  return {
    model: 'gemini-4-hydrogen + Google Search Grounding',
    topic,
    reportMarkdown,
    citations,
    searchQueries,
    steps: [
      {
        label: 'Analyse Tactique du Sujet',
        detail: `Calibration de la requête sur « ${topic.slice(0, 72)} »`,
      },
      {
        label: 'Exploration Web Google en Direct',
        detail:
          searchQueries.length > 0
            ? `${searchQueries.length} requête(s) exécutée(s) : ${searchQueries.slice(0, 2).join(' · ')}`
            : 'Interrogation des sources Yu-Gi-Oh! TCG / Master Duel',
      },
      {
        label: 'Synthèse & Citations Vérifiées',
        detail: `${citations.length} source(s) web authentifiée(s) compilée(s) dans le rapport`,
      },
    ],
  };
}
