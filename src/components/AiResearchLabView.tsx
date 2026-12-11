import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Brain,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { getCard } from '../game/cardDatabase';
import { saveProfile } from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import { CardCategory, PlayerProfile } from '../game/types';
import { CardVisual } from './CardVisual';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';

interface AiResearchLabViewProps {
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onOpenStudio3D: (cardId: string) => void;
}

type LabTab = 'SEARCH' | 'SYNERGY' | 'RESEARCH';

interface SmartSearchHit {
  cardId: string;
  similarity: number;
  matchPercent: number;
}

interface ResearchCitation {
  title: string;
  uri: string;
}

interface ResearchStep {
  label: string;
  detail: string;
}

interface ResearchResult {
  topic: string;
  model: string;
  reportMarkdown: string;
  citations: ResearchCitation[];
  searchQueries: string[];
  steps: ResearchStep[];
}

const EXTRA_CATEGORIES: CardCategory[] = ['FUSION', 'SYNCHRO', 'XYZ', 'LINK'];

const SEMANTIC_PRESETS = [
  'Dragon de lumière surpuissant capable de renverser le duel',
  'Piège défensif pour stopper une attaque directe adverse',
  'Sort pour piocher des cartes ou ressusciter un monstre du Cimetière',
  'Magicien des ténèbres et sorts arcaniques de Yugi',
  'Dieu Égyptien légendaire ou boss divin à haute attaque',
];

const RESEARCH_PRESETS = [
  'Meilleures synergies et combos classiques autour du Dragon Blanc aux Yeux Bleus',
  'Stratégies de contrôle avec Magicien Sombre et Pièges défensifs (Force de Miroir, Cylindre Magique)',
  'Comment optimiser le ratio Monstres / Magies / Pièges dans un deck Yu-Gi-Oh! de 30 à 40 cartes',
  'Comparatif tactique entre Slifer, Obelisk et le Dragon Ailé de Râ',
];

export function AiResearchLabView({
  profile,
  onUpdateProfile,
  onOpenStudio3D,
}: AiResearchLabViewProps) {
  const [activeTab, setActiveTab] = useState<LabTab>('SEARCH');

  // Tab 1: Multimodal Smart Search (gemini-embedding-2)
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [uploadedImageBase64, setUploadedImageBase64] = useState<string | null>(null);
  const [uploadedImageMime, setUploadedImageMime] = useState<string>('image/jpeg');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchHits, setSearchHits] = useState<SmartSearchHit[]>([]);
  const [searchModeUsed, setSearchModeUsed] = useState<string | null>(null);

  // Tab 2: Deck Synergy Matcher (gemini-embedding-2)
  const [synergyLoading, setSynergyLoading] = useState(false);
  const [synergyError, setSynergyError] = useState<string | null>(null);
  const [synergyHits, setSynergyHits] = useState<SmartSearchHit[]>([]);
  const [synergySummary, setSynergySummary] = useState<string | null>(null);

  // Tab 3: Live Web-Grounded Tactical Research (gemini-4-hydrogen + Google Search)
  const [researchTopic, setResearchTopic] = useState('');
  const [includeActiveDeck, setIncludeActiveDeck] = useState(true);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<ResearchResult | null>(null);

  const [deckToast, setDeckToast] = useState<string | null>(null);

  const deckCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const id of [...profile.activeDeck, ...profile.extraDeck]) {
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [profile.activeDeck, profile.extraDeck]);

  const showToast = (msg: string) => {
    setDeckToast(msg);
    window.setTimeout(() => setDeckToast(null), 2600);
  };

  const handleQuickAddCard = (cardId: string) => {
    const card = getCard(cardId);
    const isExtra = EXTRA_CATEGORIES.includes(card.category);
    const currentInDeck = deckCounts[cardId] ?? 0;
    if (currentInDeck >= 3) {
      showToast(`${card.name} est déjà à 3 exemplaires dans votre Deck.`);
      return;
    }
    if (isExtra && profile.extraDeck.length >= 10) {
      showToast('Votre Extra Deck est déjà plein (10/10).');
      return;
    }
    if (!isExtra && profile.activeDeck.length >= 40) {
      showToast('Votre Deck Principal est déjà plein (40/40).');
      return;
    }

    soundEngine.playMechanicalClick(1.1);
    const nextCollection = { ...profile.collection };
    nextCollection[cardId] = Math.max(nextCollection[cardId] ?? 0, currentInDeck + 1);

    const nextProfile: PlayerProfile = {
      ...profile,
      collection: nextCollection,
      activeDeck: isExtra ? profile.activeDeck : [...profile.activeDeck, cardId],
      extraDeck: isExtra ? [...profile.extraDeck, cardId] : profile.extraDeck,
    };
    saveProfile(nextProfile);
    onUpdateProfile(nextProfile);
    showToast(`${card.name} ajouté à votre ${isExtra ? 'Extra Deck' : 'Deck Principal'} !`);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSearchError('Veuillez sélectionner un fichier image valide (PNG, JPG ou WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) return;
      setUploadedImagePreview(dataUrl);
      setUploadedImageBase64(dataUrl.slice(commaIdx + 1));
      setUploadedImageMime(file.type || 'image/jpeg');
      setSearchError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearUploadedImage = () => {
    setUploadedImagePreview(null);
    setUploadedImageBase64(null);
  };

  const executeSmartSearch = async (overrideQuery?: string) => {
    const queryToSend = (overrideQuery ?? searchQuery).trim();
    if (!queryToSend && !uploadedImageBase64) {
      setSearchError('Décrivez une tactique ou importez une image avant de lancer la recherche.');
      return;
    }

    soundEngine.playMechanicalClick(1.08);
    setSearchLoading(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/ai/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryToSend || undefined,
          imageBase64: uploadedImageBase64 || undefined,
          imageMimeType: uploadedImageBase64 ? uploadedImageMime : undefined,
          topK: 10,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Erreur serveur HTTP ${res.status}`);
      }
      const list = Array.isArray(data.matches)
        ? data.matches
        : Array.isArray(data.results)
          ? data.results
          : [];
      setSearchHits(list);
      setSearchModeUsed(data.mode ?? 'text');
    } catch (err) {
      setSearchHits([]);
      setSearchError(err instanceof Error ? err.message : 'Échec de la recherche sémantique IA.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSmartSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeSmartSearch();
  };

  const executeDeckSynergy = async () => {
    soundEngine.playMechanicalClick(1.1);
    setSynergyLoading(true);
    setSynergyError(null);

    try {
      const res = await fetch('/api/ai/deck-synergy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckCardIds: [...profile.activeDeck, ...profile.extraDeck],
          topK: 8,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Erreur serveur HTTP ${res.status}`);
      }
      const list = Array.isArray(data.recommendations)
        ? data.recommendations
        : Array.isArray(data.results)
          ? data.results
          : [];
      setSynergyHits(list);
      setSynergySummary(data.deckSummary ?? null);
    } catch (err) {
      setSynergyHits([]);
      setSynergyError(err instanceof Error ? err.message : 'Échec de l’analyse de synergie IA.');
    } finally {
      setSynergyLoading(false);
    }
  };

  const executeWebResearch = async (overrideTopic?: string) => {
    const topicToSend = (overrideTopic ?? researchTopic).trim();
    if (!topicToSend) {
      setResearchError('Entrez une question stratégique ou choisissez un sujet ci-dessous.');
      return;
    }

    soundEngine.playMechanicalClick(1.1);
    setResearchLoading(true);
    setResearchError(null);

    try {
      const res = await fetch('/api/ai/meta-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicToSend,
          activeDeckIds: includeActiveDeck ? profile.activeDeck : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Erreur serveur HTTP ${res.status}`);
      }
      setResearchResult(data as ResearchResult);
    } catch (err) {
      setResearchResult(null);
      setResearchError(err instanceof Error ? err.message : 'Échec de la recherche Web IA.');
    } finally {
      setResearchLoading(false);
    }
  };

  const handleResearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeWebResearch();
  };

  return (
    <div
      data-testid="ai-research-lab-view"
      className="relative flex-1 w-full bg-[#070a12] text-slate-100 flex flex-col overflow-x-hidden"
    >
      <MenuAmbientBackdrop variant="cyan" showMagicCircle={false} />

      <main className="relative z-10 flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* Top Banner + Studio 3D Direct Entry */}
        <section className="millennium-frame rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-[11px] font-mono-num uppercase tracking-widest text-cyan-300 font-bold">
              LABORATOIRE STRATÉGIQUE KAIBACORP
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-amber-300 mt-0.5">
              Labo IA : Recherche Sémantique, Synergies & Veille Web
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Trouvez instantanément des cartes par idée ou image grâce aux vecteurs sémantiques, découvrez les meilleures synergies pour votre Deck actif, ou lancez un dossier stratégique sourcé sur le Web.
            </p>
          </div>

          <button
            type="button"
            data-testid="lab-open-studio-3d-btn"
            onClick={() => {
              soundEngine.playHoloSummon(8, false);
              onOpenStudio3D(profile.activeDeck[0] ?? 'dragon_blanc_yeux_bleus');
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 hover:brightness-110 text-slate-950 font-display text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-lg shrink-0"
          >
            <Box className="w-4 h-4" />
            Ouvrir le Studio Hologramme 3D
          </button>
        </section>

        {deckToast && (
          <div
            role="status"
            className="rounded-xl bg-emerald-950/90 border border-emerald-400/60 px-4 py-2.5 text-xs font-display font-bold text-emerald-200"
          >
            {deckToast}
          </div>
        )}

        {/* 3 Clean Primary Mode Tabs */}
        <div
          role="tablist"
          aria-label="Outils du Laboratoire IA"
          className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3"
        >
          {(
            [
              {
                id: 'SEARCH' as const,
                label: 'Recherche Sémantique & Image',
                icon: Search,
              },
              {
                id: 'SYNERGY' as const,
                label: `Synergie Deck (${profile.activeDeck.length} cartes)`,
                icon: Wand2,
              },
              {
                id: 'RESEARCH' as const,
                label: 'Recherche Web Stratégique',
                icon: Globe,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ai-lab-tab-${tab.id.toLowerCase()}`}
                onClick={() => {
                  soundEngine.playMechanicalClick(1.04);
                  setActiveTab(tab.id);
                }}
                className={`px-4 py-2 rounded-xl border font-display text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-md'
                    : 'bg-[#0b1326] text-slate-200 border-slate-700 hover:border-cyan-400/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ================================================================= */}
        {/* TAB 1: MULTIMODAL SMART SEARCH & MATCH (gemini-embedding-2)       */}
        {/* ================================================================= */}
        {activeTab === 'SEARCH' && (
          <section className="flex flex-col gap-5">
            <form
              onSubmit={handleSmartSearchSubmit}
              className="kaiba-panel rounded-2xl p-5 flex flex-col gap-4"
            >
              <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-1 flex flex-col gap-1.5">
                  <label
                    htmlFor="ai-smart-search-input"
                    className="font-display text-xs font-bold text-cyan-200"
                  >
                    Décrivez un rôle tactique, un style de monstre ou un combo
                  </label>
                  <input
                    id="ai-smart-search-input"
                    data-testid="ai-smart-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ex : un dragon invincible qui détruit le terrain ou un piège contre-attaque…"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#080e1d] border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex items-end gap-2">
                  <label
                    htmlFor="ai-image-upload"
                    className="px-3.5 py-2.5 rounded-xl bg-[#0d172e] hover:bg-[#152548] border border-cyan-400/50 text-cyan-200 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {uploadedImagePreview ? 'Changer Image' : 'Image (Optionnel)'}
                  </label>
                  <input
                    id="ai-image-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />

                  <button
                    type="submit"
                    data-testid="ai-smart-search-submit"
                    disabled={searchLoading}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-display text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    {searchLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Brain className="w-4 h-4" />
                    )}
                    {searchLoading ? 'Analyse…' : 'Trouver les Cartes'}
                  </button>
                </div>
              </div>

              {uploadedImagePreview && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#091224] border border-cyan-500/40 w-fit">
                  <img
                    src={uploadedImagePreview}
                    alt="Aperçu de l'image de recherche"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-700"
                  />
                  <div className="text-xs">
                    <div className="font-display font-bold text-cyan-200">
                      Recherche multimodale prête
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Image vectorisée avec votre requête
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearUploadedImage}
                    aria-label="Retirer l'image importée"
                    className="p-1 rounded bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Quick Semantic Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-display font-bold text-slate-400">
                  Idées rapides :
                </span>
                {SEMANTIC_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSearchQuery(preset);
                      void executeSmartSearch(preset);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0b1428] hover:bg-[#142342] border border-slate-700 hover:border-amber-400/60 text-[11px] text-slate-200 cursor-pointer text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </form>

            {searchError && (
              <div
                role="alert"
                data-testid="ai-smart-search-error"
                className="rounded-xl bg-rose-950/85 border border-rose-400/60 p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-100"
              >
                <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-rose-200">
                    Impossible d’exécuter la recherche sémantique
                  </div>
                  <p className="mt-0.5 text-rose-100/90">{searchError}</p>
                </div>
              </div>
            )}

            {searchHits.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm sm:text-base font-black text-amber-300">
                    Meilleures correspondances ({searchHits.length} cartes)
                  </h2>
                  {searchModeUsed && (
                    <span className="font-mono-num text-[11px] text-cyan-300">
                      Mode : {searchModeUsed === 'multimodal' ? 'Texte + Image' : searchModeUsed === 'image' ? 'Image' : 'Sémantique Texte'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                  {searchHits.map((hit) => {
                    const card = getCard(hit.cardId);
                    const inDeck = deckCounts[hit.cardId] ?? 0;
                    return (
                      <div
                        key={hit.cardId}
                        data-testid={`ai-search-hit-${hit.cardId}`}
                        className="p-3 rounded-2xl bg-[#0b1326] border border-cyan-500/35 flex flex-col items-center gap-2.5"
                      >
                        <div className="w-full flex items-center justify-between text-[11px] font-mono-num">
                          <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 text-amber-200 font-black">
                            {hit.matchPercent}% match
                          </span>
                          <span className="text-slate-400">Deck {inDeck}/3</span>
                        </div>

                        <CardVisual card={card} size="sm" />

                        <p className="text-[11px] text-slate-300 text-center line-clamp-2 min-h-[32px]">
                          {card.effectText}
                        </p>

                        <div className="w-full grid grid-cols-2 gap-1.5 mt-auto">
                          <button
                            type="button"
                            onClick={() => handleQuickAddCard(card.id)}
                            disabled={inDeck >= 3}
                            className="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/50 text-emerald-200 font-display text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Deck
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playHoloSummon(7, false);
                              onOpenStudio3D(card.id);
                            }}
                            className="py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 font-display text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Box className="w-3.5 h-3.5" />
                            3D
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 2: ACTIVE DECK SYNERGY MATCHER (gemini-embedding-2)           */}
        {/* ================================================================= */}
        {activeTab === 'SYNERGY' && (
          <section className="flex flex-col gap-5">
            <div className="kaiba-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-lg font-black text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                  Recommandations de Synergie pour votre Deck Actif
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Analyse vectorielle de vos {profile.activeDeck.length} cartes du Deck Principal et {profile.extraDeck.length} cartes de l’Extra Deck pour identifier les renforts les plus complémentaires du catalogue.
                </p>
              </div>
              <button
                type="button"
                data-testid="ai-synergy-run-btn"
                disabled={synergyLoading}
                onClick={() => void executeDeckSynergy()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-display text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer"
              >
                {synergyLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                {synergyLoading ? 'Calcul des synergies…' : 'Analyser mon Deck'}
              </button>
            </div>

            {synergyError && (
              <div
                role="alert"
                data-testid="ai-synergy-error"
                className="rounded-xl bg-rose-950/85 border border-rose-400/60 p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-100"
              >
                <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-rose-200">
                    Impossible de calculer les synergies
                  </div>
                  <p className="mt-0.5 text-rose-100/90">{synergyError}</p>
                </div>
              </div>
            )}

            {synergySummary && (
              <div className="rounded-xl bg-[#091224] border border-cyan-500/35 px-4 py-3 text-xs text-cyan-200">
                <strong className="font-display text-amber-300">Profil détecté : </strong>
                {synergySummary}
              </div>
            )}

            {synergyHits.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {synergyHits.map((hit) => {
                  const card = getCard(hit.cardId);
                  const inDeck = deckCounts[hit.cardId] ?? 0;
                  return (
                    <div
                      key={hit.cardId}
                      className="p-3 rounded-2xl bg-[#0b1326] border border-amber-400/35 flex flex-col items-center gap-2.5"
                    >
                      <div className="w-full flex items-center justify-between text-[11px] font-mono-num">
                        <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-black">
                          Synergie {hit.matchPercent}%
                        </span>
                        <span className="text-slate-400">Deck {inDeck}/3</span>
                      </div>

                      <CardVisual card={card} size="sm" />

                      <p className="text-[11px] text-slate-300 text-center line-clamp-2 min-h-[32px]">
                        {card.effectText}
                      </p>

                      <div className="w-full grid grid-cols-2 gap-1.5 mt-auto">
                        <button
                          type="button"
                          onClick={() => handleQuickAddCard(card.id)}
                          disabled={inDeck >= 3}
                          className="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/50 text-emerald-200 font-display text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Ajouter
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playHoloSummon(7, false);
                            onOpenStudio3D(card.id);
                          }}
                          className="py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 font-display text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Box className="w-3.5 h-3.5" />
                          3D
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 3: LIVE WEB-GROUNDED TACTICAL RESEARCH (Google Search)        */}
        {/* ================================================================= */}
        {activeTab === 'RESEARCH' && (
          <section className="flex flex-col gap-5">
            <form
              onSubmit={handleResearchSubmit}
              className="kaiba-panel rounded-2xl p-5 flex flex-col gap-4"
            >
              <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-1 flex flex-col gap-1.5">
                  <label
                    htmlFor="ai-research-topic-input"
                    className="font-display text-xs font-bold text-amber-300"
                  >
                    Question stratégique, archétype ou match-up Yu-Gi-Oh! à analyser sur le Web
                  </label>
                  <input
                    id="ai-research-topic-input"
                    data-testid="ai-research-topic-input"
                    type="text"
                    value={researchTopic}
                    onChange={(e) => setResearchTopic(e.target.value)}
                    placeholder="Ex : Quels sont les meilleurs combos et contres pour un deck Dragon Blanc ?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#080e1d] border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    data-testid="ai-research-submit-btn"
                    disabled={researchLoading}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-display text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    {researchLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Globe className="w-4 h-4" />
                    )}
                    {researchLoading ? 'Recherche Web en cours…' : 'Lancer la Recherche Web'}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={includeActiveDeck}
                  onChange={(e) => setIncludeActiveDeck(e.target.checked)}
                  className="accent-amber-400"
                />
                Inclure la liste de mon Deck actif ({profile.activeDeck.length} cartes) dans l’analyse
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-display font-bold text-slate-400">
                  Sujets recommandés :
                </span>
                {RESEARCH_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setResearchTopic(preset);
                      void executeWebResearch(preset);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0b1428] hover:bg-[#142342] border border-slate-700 hover:border-cyan-400/60 text-[11px] text-slate-200 cursor-pointer text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </form>

            {researchError && (
              <div
                role="alert"
                data-testid="ai-research-error"
                className="rounded-xl bg-rose-950/85 border border-rose-400/60 p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-100"
              >
                <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-rose-200">
                    Impossible de terminer la recherche Web
                  </div>
                  <p className="mt-0.5 text-rose-100/90">{researchError}</p>
                </div>
              </div>
            )}

            {researchResult && (
              <div
                data-testid="ai-research-report"
                className="grid grid-cols-1 lg:grid-cols-[1.6fr_0.9fr] gap-5"
              >
                <article className="millennium-frame rounded-2xl p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <h2 className="font-display text-base sm:text-lg font-black text-amber-300">
                      Dossier Tactique : {researchResult.topic}
                    </h2>
                  </div>
                  <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {researchResult.reportMarkdown}
                  </div>
                </article>

                <aside className="flex flex-col gap-4">
                  {/* Execution Steps */}
                  <div className="kaiba-panel rounded-2xl p-4 flex flex-col gap-2">
                    <h3 className="font-display text-xs font-black uppercase tracking-wider text-cyan-300">
                      Étapes de Recherche
                    </h3>
                    <ol className="space-y-2 text-xs text-slate-300">
                      {researchResult.steps.map((step, i) => (
                        <li key={i} className="p-2 rounded-lg bg-[#091224] border border-slate-800">
                          <div className="font-display font-bold text-cyan-200">
                            {i + 1}. {step.label}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{step.detail}</div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Grounded Web Citations */}
                  <div className="kaiba-panel rounded-2xl p-4 flex flex-col gap-2.5">
                    <h3 className="font-display text-xs font-black uppercase tracking-wider text-amber-300">
                      Sources Web Vérifiées ({researchResult.citations.length})
                    </h3>
                    {researchResult.citations.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Aucune source externe retournée pour cette requête.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {researchResult.citations.map((cit, idx) => (
                          <li key={`${cit.uri}_${idx}`}>
                            <a
                              href={cit.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2.5 rounded-xl bg-[#091224] hover:bg-[#11203d] border border-slate-800 hover:border-cyan-400/60 flex items-center justify-between gap-2 text-xs text-cyan-200 transition-colors"
                            >
                              <span className="truncate font-semibold">{cit.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
