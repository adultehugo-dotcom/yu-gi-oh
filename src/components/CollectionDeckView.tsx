import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  Brain,
  Check,
  Copy,
  Dices,
  Download,
  Hammer,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ALL_CARDS, DECK_PRESETS, getCard } from '../game/cardDatabase';
import {
  applyDeckPreset,
  craftCard,
  decodeDeckCode,
  disenchantCard,
  encodeDeckCode,
  saveProfile,
} from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import {
  CardCategory,
  CardDefinition,
  CardEraTag,
  CardRarity,
  MonsterAttribute,
  PlayerProfile,
} from '../game/types';
import { CardVisual } from './CardVisual';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';

interface CollectionDeckViewProps {
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onBack: () => void;
  onOpenStudio3D?: (cardId: string) => void;
  onOpenAiLab?: () => void;
}

const EXTRA_CATEGORIES: CardCategory[] = ['FUSION', 'SYNCHRO', 'XYZ', 'LINK'];

export function CollectionDeckView({
  profile,
  onUpdateProfile,
  onOpenStudio3D,
  onOpenAiLab,
}: CollectionDeckViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [attrFilter, setAttrFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [eraFilter, setEraFilter] = useState<string>('ALL');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [fanOnly, setFanOnly] = useState(false);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'ATK_DESC' | 'DEF_DESC' | 'LEVEL_DESC' | 'RARITY_DESC' | 'OWNED_DESC'>('ATK_DESC');
  const [visibleLimit, setVisibleLimit] = useState(20);

  const [selectedCard, setSelectedCard] = useState<CardDefinition>(getCard('dragon_blanc_yeux_bleus'));
  const [hoveredCard, setHoveredCard] = useState<CardDefinition | null>(null);
  const [simulatedHand, setSimulatedHand] = useState<string[] | null>(null);
  const [handDrawCount, setHandDrawCount] = useState(0);
  const [forgePulse, setForgePulse] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const fanCardCount = useMemo(() => ALL_CARDS.filter((c) => c.isFanCard).length, []);

  const mainDeckCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of profile.activeDeck) map[id] = (map[id] ?? 0) + 1;
    return map;
  }, [profile.activeDeck]);

  const extraDeckCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of profile.extraDeck) map[id] = (map[id] ?? 0) + 1;
    return map;
  }, [profile.extraDeck]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CARDS.filter((c) => {
      if (ownedOnly && (profile.collection[c.id] ?? 0) === 0) return false;
      if (fanOnly && !c.isFanCard) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (attrFilter !== 'ALL' && c.attribute !== attrFilter) return false;
      if (levelFilter !== 'ALL') {
        const lv = c.level ?? c.rank ?? 0;
        if (levelFilter === '1-4' && (lv < 1 || lv > 4)) return false;
        if (levelFilter === '5-6' && (lv < 5 || lv > 6)) return false;
        if (levelFilter === '7-8' && (lv < 7 || lv > 8)) return false;
        if (levelFilter === '9+' && lv < 9) return false;
      }
      if (eraFilter !== 'ALL' && c.eraTag !== eraFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.effectText.toLowerCase().includes(q) &&
        !(c.archetype ?? '').toLowerCase().includes(q) &&
        !(c.fanCreator ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'DEF_DESC') return (b.def ?? 0) - (a.def ?? 0);
      if (sortBy === 'LEVEL_DESC') return (b.level ?? b.rank ?? 0) - (a.level ?? a.rank ?? 0);
      if (sortBy === 'RARITY_DESC') {
        const order: Record<CardRarity, number> = { FAN: 6, SHR: 5, UR: 4, SR: 3, R: 2, N: 1 };
        return (order[b.rarity] ?? 0) - (order[a.rarity] ?? 0) || (b.atk ?? 0) - (a.atk ?? 0);
      }
      if (sortBy === 'OWNED_DESC') {
        return (profile.collection[b.id] ?? 0) - (profile.collection[a.id] ?? 0) || (b.atk ?? 0) - (a.atk ?? 0);
      }
      return (b.atk ?? 0) - (a.atk ?? 0);
    });
  }, [search, categoryFilter, attrFilter, levelFilter, eraFilter, rarityFilter, fanOnly, ownedOnly, sortBy, profile.collection]);

  // Deck Analytics: Level Curve, Type Ratio & Tactical Health Score (/100)
  const deckStats = useMemo(() => {
    let monsters = 0;
    let spells = 0;
    let traps = 0;
    const curve = { lv1_4: 0, lv5_6: 0, lv7_8: 0, lv9_plus: 0 };

    for (const id of profile.activeDeck) {
      const c = getCard(id);
      if (c.category === 'SPELL') spells += 1;
      else if (c.category === 'TRAP') traps += 1;
      else {
        monsters += 1;
        const lv = c.level ?? 4;
        if (lv <= 4) curve.lv1_4 += 1;
        else if (lv <= 6) curve.lv5_6 += 1;
        else if (lv <= 8) curve.lv7_8 += 1;
        else curve.lv9_plus += 1;
      }
    }
    const maxBar = Math.max(1, curve.lv1_4, curve.lv5_6, curve.lv7_8, curve.lv9_plus);
    const total = profile.activeDeck.length;
    const sizeScore = total >= 20 && total <= 40 ? (total >= 26 && total <= 34 ? 35 : 28) : 10;
    const lowLvScore = Math.min(35, Math.round((Math.min(curve.lv1_4, 10) / 10) * 35));
    const supportCount = spells + traps;
    const supportScore = Math.min(30, Math.round((Math.min(supportCount, 8) / 8) * 30));
    const healthScore = Math.min(100, sizeScore + lowLvScore + supportScore);
    const healthLabel =
      healthScore >= 85
        ? 'Équilibre Champion Battle City'
        : healthScore >= 68
          ? 'Deck Compétitif Solide'
          : 'Renforcez les Monstres Nv 1-4 & Magies';

    return { monsters, spells, traps, curve, maxBar, healthScore, healthLabel };
  }, [profile.activeDeck]);

  const addToDeck = (card: CardDefinition) => {
    const owned = profile.collection[card.id] ?? 0;
    const isExtra = EXTRA_CATEGORIES.includes(card.category);
    const inDeck = isExtra ? (extraDeckCounts[card.id] ?? 0) : (mainDeckCounts[card.id] ?? 0);
    if (inDeck >= owned || inDeck >= 3) return;
    if (isExtra && profile.extraDeck.length >= 10) return;
    if (!isExtra && profile.activeDeck.length >= 40) return;

    soundEngine.playMechanicalClick(1.1);
    const next: PlayerProfile = {
      ...profile,
      activeDeck: isExtra ? profile.activeDeck : [...profile.activeDeck, card.id],
      extraDeck: isExtra ? [...profile.extraDeck, card.id] : profile.extraDeck,
    };
    saveProfile(next);
    onUpdateProfile(next);
  };

  const removeFromDeck = (card: CardDefinition) => {
    const isExtra = EXTRA_CATEGORIES.includes(card.category);
    const list = isExtra ? [...profile.extraDeck] : [...profile.activeDeck];
    const idx = list.lastIndexOf(card.id);
    if (idx === -1) return;
    if (!isExtra && list.length <= 20) return;

    soundEngine.playMechanicalClick(0.9);
    list.splice(idx, 1);
    const next: PlayerProfile = {
      ...profile,
      activeDeck: isExtra ? profile.activeDeck : list,
      extraDeck: isExtra ? list : profile.extraDeck,
    };
    saveProfile(next);
    onUpdateProfile(next);
  };

  const handleSimulateHand = () => {
    soundEngine.playCardDraw();
    const pool = [...profile.activeDeck];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setSimulatedHand(pool.slice(0, 5));
    setHandDrawCount((n) => n + 1);
  };

  const handleCopyDeckCode = () => {
    const code = encodeDeckCode(profile.activeDeck, profile.extraDeck);
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setCodeMessage(`Code Deck copié (${profile.activeDeck.length} + ${profile.extraDeck.length} cartes) !`);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleImportDeckCode = () => {
    const decoded = decodeDeckCode(importCode);
    if (!decoded) {
      setCodeMessage('Code invalide. Il doit commencer par YGOHN- et contenir 20 à 40 cartes.');
      return;
    }
    const nextCol = { ...profile.collection };
    const req: Record<string, number> = {};
    for (const id of [...decoded.mainDeck, ...decoded.extraDeck]) req[id] = (req[id] ?? 0) + 1;
    for (const [id, cnt] of Object.entries(req)) nextCol[id] = Math.max(nextCol[id] ?? 0, cnt);

    const next: PlayerProfile = {
      ...profile,
      collection: nextCol,
      activeDeck: decoded.mainDeck,
      extraDeck: decoded.extraDeck,
    };
    saveProfile(next);
    onUpdateProfile(next);
    setImportCode('');
    setCodeMessage('Deck importé avec succès dans votre Disque de Duel !');
  };

  const triggerForgeBurst = () => {
    setForgePulse(true);
    window.setTimeout(() => setForgePulse(false), 620);
  };

  const handleAutoCompleteTo30 = () => {
    const targetSize = 30;
    if (profile.activeDeck.length >= targetSize) {
      setCodeMessage('Votre Deck Principal comporte déjà 30 cartes ou plus !');
      return;
    }
    const nextMain = [...profile.activeDeck];
    const counts: Record<string, number> = { ...mainDeckCounts };
    const candidates = ALL_CARDS.filter(
      (c) => !EXTRA_CATEGORIES.includes(c.category) && (profile.collection[c.id] ?? 0) > (counts[c.id] ?? 0)
    ).sort((a, b) => {
      const scoreCard = (card: CardDefinition) => {
        if (card.category === 'SPELL' || card.category === 'TRAP') return 2250;
        const lv = card.level ?? 4;
        if (lv <= 4) return (card.atk ?? 1200) + 700;
        return (card.atk ?? 2000) - 100;
      };
      return scoreCard(b) - scoreCard(a);
    });

    for (const card of candidates) {
      if (nextMain.length >= targetSize) break;
      const owned = profile.collection[card.id] ?? 0;
      while (
        nextMain.length < targetSize &&
        (counts[card.id] ?? 0) < owned &&
        (counts[card.id] ?? 0) < 3
      ) {
        nextMain.push(card.id);
        counts[card.id] = (counts[card.id] ?? 0) + 1;
      }
    }

    soundEngine.playHoloSummon(7, false);
    const next: PlayerProfile = {
      ...profile,
      activeDeck: nextMain,
    };
    saveProfile(next);
    onUpdateProfile(next);
    setCodeMessage(`Deck optimisé et complété à ${nextMain.length} cartes !`);
  };

  const handleResetFilters = () => {
    soundEngine.playMechanicalClick(0.95);
    setSearch('');
    setCategoryFilter('ALL');
    setAttrFilter('ALL');
    setLevelFilter('ALL');
    setEraFilter('ALL');
    setRarityFilter('ALL');
    setFanOnly(false);
    setOwnedOnly(false);
    setSortBy('ATK_DESC');
  };

  const selectedOwned = profile.collection[selectedCard.id] ?? 0;
  const selectedIsExtra = EXTRA_CATEGORIES.includes(selectedCard.category);
  const selectedInDeck = selectedIsExtra
    ? (extraDeckCounts[selectedCard.id] ?? 0)
    : (mainDeckCounts[selectedCard.id] ?? 0);

  const previewCard = hoveredCard ?? selectedCard;

  return (
    <div className="relative flex-1 w-full bg-[#070a12] text-slate-100 flex flex-col overflow-x-hidden">
      <MenuAmbientBackdrop variant="cyan" showMagicCircle={false} />

      {/* Page Sub-Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-2 max-w-[1440px] w-full mx-auto">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-amber-300">
            Deck Builder Pro & Forge Holographique
          </h1>
          <p className="text-xs text-slate-300">
            Deck Principal : {profile.activeDeck.length}/40 (min 20) · Extra Deck : {profile.extraDeck.length}/10 · Survolez une carte pour l’inspecter instantanément
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            data-testid="deck-auto-complete-btn"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleAutoCompleteTo30}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            Optimiser à 30 Cartes
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleSimulateHand}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Dices className="w-4 h-4" />
            Simuler Main (5)
          </motion.button>
          {onOpenAiLab && (
            <motion.button
              type="button"
              data-testid="deck-open-ai-lab-btn"
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                soundEngine.playMechanicalClick(1.08);
                onOpenAiLab();
              }}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" />
              Recherche IA & Synergies
            </motion.button>
          )}
        </div>
      </div>

      {/* Presets Strip */}
      <div className="relative z-10 px-6 py-3 bg-[#090f1d]/90 border-b border-slate-800/80 flex flex-wrap items-center gap-2">
        <span className="font-display text-xs font-bold text-amber-300 mr-2">
          Decks Légendaires (1 clic) :
        </span>
        {DECK_PRESETS.map((preset) => (
          <motion.button
            key={preset.id}
            type="button"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              const next = applyDeckPreset(profile, preset.id);
              if (next) {
                soundEngine.playHoloSummon(7, false);
                onUpdateProfile(next);
                setCodeMessage(`Deck « ${preset.name} » chargé !`);
              }
            }}
            className="px-3 py-1 rounded-md bg-[#111a2f] hover:bg-amber-400 hover:text-slate-950 border border-amber-500/35 text-xs font-display font-bold text-amber-100 transition-colors cursor-pointer"
          >
            {preset.character} — {preset.name}
          </motion.button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div className="relative z-10 flex-1 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 p-6 max-w-[1440px] w-full mx-auto">
        {/* LEFT: Search, Multi-Filters & Card Grid */}
        <section className="flex flex-col gap-4 min-w-0">
          {/* Animated Simulated Opening Hand Drawer */}
          <AnimatePresence>
            {simulatedHand && (
              <motion.div
                key="sim-hand-drawer"
                initial={{ opacity: 0, y: -16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -14, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="millennium-frame rounded-xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-amber-300">
                    Simulateur de Main de Départ (5 cartes tirées de votre Deck)
                  </span>
                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleSimulateHand}
                      className="px-3 py-1 rounded bg-amber-400 text-slate-950 font-display text-xs font-black cursor-pointer"
                    >
                      Retirer 5 cartes
                    </motion.button>
                    <button
                      type="button"
                      onClick={() => setSimulatedHand(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Fermer
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 justify-center py-1">
                  {simulatedHand.map((id, i) => (
                    <motion.div
                      key={`${handDrawCount}_${id}_${i}`}
                      initial={{ opacity: 0, y: 36, rotate: (i - 2) * 10, scale: 0.78 }}
                      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                      whileHover={{ y: -10, scale: 1.07 }}
                      transition={{
                        delay: i * 0.075,
                        type: 'spring',
                        stiffness: 300,
                        damping: 20,
                      }}
                    >
                      <CardVisual
                        card={getCard(id)}
                        size="sm"
                        onClick={() => setSelectedCard(getCard(id))}
                      />
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Filter Bar */}
          <div className="kaiba-panel rounded-xl p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher Dragon Blanc, Exodia, Synchro…"
                aria-label="Rechercher une carte"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-400"
              />
            </div>

            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs font-display text-slate-100"
            >
              <option value="ALL">Toutes Catégories</option>
              <option value="MONSTER">Monstres</option>
              <option value="FUSION">Fusion</option>
              <option value="RITUAL">Rituel</option>
              <option value="SYNCHRO">Synchro</option>
              <option value="XYZ">Xyz</option>
              <option value="LINK">Lien (Link)</option>
              <option value="SPELL">Magies</option>
              <option value="TRAP">Pièges</option>
            </select>

            <select
              aria-label="Filtrer par archétype de personnage"
              value={eraFilter}
              onChange={(e) => setEraFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs font-display text-slate-100"
            >
              <option value="ALL">Tous Duellistes / Ères</option>
              {(['Yugi', 'Kaiba', 'Joey', 'Exodia', 'Dieux', 'Extra', 'Classique', 'FanCard'] as CardEraTag[]).map(
                (era) => (
                  <option key={era} value={era}>
                    {era}
                  </option>
                )
              )}
            </select>

            <select
              aria-label="Filtrer par attribut"
              value={attrFilter}
              onChange={(e) => setAttrFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs font-display text-slate-100"
            >
              <option value="ALL">Tous Attributs</option>
              {(['LUMIÈRE', 'TÉNÈBRES', 'FEU', 'EAU', 'TERRE', 'VENT', 'DIVIN'] as MonsterAttribute[]).map(
                (a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                )
              )}
            </select>

            <select
              aria-label="Filtrer par niveau ou rang"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs font-display text-slate-100"
            >
              <option value="ALL">Tous Niveaux</option>
              <option value="1-4">Nv 1–4 (Sans Sacrifice)</option>
              <option value="5-6">Nv 5–6 (1 Sacrifice)</option>
              <option value="7-8">Nv 7–8 (2 Sacrifices)</option>
              <option value="9+">Nv 9+ / Dieux</option>
            </select>

            <select
              aria-label="Filtrer par rareté"
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs font-display text-slate-100"
            >
              <option value="ALL">Toutes Raretés</option>
              {(['N', 'R', 'SR', 'UR', 'SHR', 'FAN'] as CardRarity[]).map((r) => (
                <option key={r} value={r}>
                  {r === 'FAN' ? 'FAN (FanCard)' : r}
                </option>
              ))}
            </select>

            <select
              aria-label="Trier les cartes"
              data-testid="deck-sort-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'ATK_DESC' | 'DEF_DESC' | 'LEVEL_DESC' | 'RARITY_DESC' | 'OWNED_DESC'
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-cyan-500/45 text-xs font-display text-cyan-200"
            >
              <option value="ATK_DESC">Tri : ATK Décroissant</option>
              <option value="DEF_DESC">Tri : DEF Décroissant</option>
              <option value="LEVEL_DESC">Tri : Niveau / Rang</option>
              <option value="RARITY_DESC">Tri : Rareté (FAN/SHR)</option>
              <option value="OWNED_DESC">Tri : Exemplaires Possédés</option>
            </select>

            <button
              type="button"
              data-testid="filter-fancard-btn"
              onClick={() => {
                soundEngine.playMechanicalClick(1.1);
                setFanOnly((prev) => !prev);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                fanOnly
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.35)]'
                  : 'bg-[#081917] border-emerald-500/45 text-emerald-300 hover:border-emerald-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              FanCards ({fanCardCount})
            </button>

            <label className="flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={ownedOnly}
                onChange={(e) => setOwnedOnly(e.target.checked)}
                className="accent-amber-400"
              />
              Possédées
            </label>

            <button
              type="button"
              data-testid="deck-reset-filters-btn"
              onClick={handleResetFilters}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-display text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Réinitialiser
            </button>

            <span className="ml-auto text-[11px] font-mono-num text-slate-400">
              {filteredCards.length} / {ALL_CARDS.length} cartes
            </span>
          </div>

          {/* Animated Cards Catalog Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {filteredCards.slice(0, visibleLimit).map((card, idx) => {
              const owned = profile.collection[card.id] ?? 0;
              const isExtra = EXTRA_CATEGORIES.includes(card.category);
              const inDeck = isExtra
                ? (extraDeckCounts[card.id] ?? 0)
                : (mainDeckCounts[card.id] ?? 0);

              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.018, 0.28), duration: 0.24 }}
                  whileHover={{ y: -4 }}
                  className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-colors ${
                    selectedCard.id === card.id
                      ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.2)]'
                      : 'bg-[#0c1324] border-slate-800 hover:border-slate-600'
                  } ${owned === 0 ? 'opacity-65' : ''}`}
                >
                  <CardVisual
                    card={card}
                    size="sm"
                    selected={selectedCard.id === card.id}
                    onMouseEnter={() => setHoveredCard(card)}
                    onMouseLeave={() => setHoveredCard(null)}
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.0);
                      setSelectedCard(card);
                    }}
                  />
                  <div className="w-full flex items-center justify-between px-1 text-[10px] font-mono-num">
                    <span className="text-slate-300">Poss. {owned}/3</span>
                    <span className="text-amber-300 font-bold">Deck {inDeck}</span>
                  </div>
                  <div className="w-full grid grid-cols-2 gap-1">
                    <motion.button
                      type="button"
                      disabled={inDeck === 0}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => removeFromDeck(card)}
                      aria-label={`Retirer ${card.name} du deck`}
                      className="py-1 rounded bg-slate-900 hover:bg-rose-950 disabled:opacity-30 border border-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3 text-rose-300" />
                    </motion.button>
                    <motion.button
                      type="button"
                      disabled={inDeck >= owned || inDeck >= 3}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => addToDeck(card)}
                      aria-label={`Ajouter ${card.name} au deck`}
                      className="py-1 rounded bg-slate-900 hover:bg-emerald-950 disabled:opacity-30 border border-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-emerald-300" />
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {filteredCards.length > visibleLimit && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                data-testid="deck-load-more-btn"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.05);
                  setVisibleLimit((prev) => prev + 30);
                }}
                className="px-4 py-2 rounded-lg bg-[#0d162b] hover:bg-[#142242] border border-cyan-500/45 text-cyan-200 font-display text-xs font-bold cursor-pointer"
              >
                Afficher +30 cartes ({Math.min(visibleLimit, filteredCards.length)} / {filteredCards.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.1);
                  setVisibleLimit(filteredCards.length);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 font-display text-xs font-bold cursor-pointer"
              >
                Tout afficher ({filteredCards.length})
              </button>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR: Animated Inspector, Forge, Level Curve & Deck Code */}
        <aside className="flex flex-col gap-4">
          {/* Card Inspector & Holographic Forge (Modif #15) */}
          <div className="relative millennium-frame rounded-xl p-4 flex flex-col items-center gap-3 overflow-hidden">
            {/* Sacred Geometry Holographic Ring Behind Inspected Card */}
            <svg
              viewBox="0 0 240 240"
              className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 w-56 h-56 opacity-25 animate-astrolabe-slow"
              aria-hidden="true"
            >
              <circle cx="120" cy="120" r="108" fill="none" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="6 6" />
              <circle cx="120" cy="120" r="88" fill="none" stroke="#facc15" strokeWidth="1" />
              <polygon points="120,16 210,172 30,172" fill="none" stroke="#eab308" strokeWidth="1" strokeOpacity="0.65" />
              <polygon points="120,224 210,68 30,68" fill="none" stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.65" />
            </svg>

            {forgePulse && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                <div className="w-36 h-36 rounded-full border-4 border-cyan-300 animate-shockwave" />
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={previewCard.id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="relative z-10 flex flex-col items-center gap-3 w-full"
              >
                <div className="animate-levitate-gentle">
                  <CardVisual card={previewCard} size="lg" />
                </div>
                {previewCard.isFanCard && (
                  <div className="px-2.5 py-1 rounded-md bg-emerald-950/90 border border-emerald-400/70 text-[10px] font-display font-bold text-emerald-200 tracking-wide uppercase text-center">
                    SOURCE INTERNET · {previewCard.fanCreator ?? 'COMMUNAUTÉ YU-GI-OH! FANON'}
                  </div>
                )}
                <div className="w-full text-xs text-slate-300 text-center italic">
                  « {previewCard.loreText} »
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="w-full grid grid-cols-2 gap-2">
              <motion.button
                type="button"
                disabled={selectedOwned >= 3 || profile.holoDust < selectedCard.craftCost}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  const next = craftCard(profile, selectedCard.id);
                  if (next) {
                    soundEngine.playPackReveal(selectedCard.rarity);
                    triggerForgeBurst();
                    onUpdateProfile(next);
                  }
                }}
                className="btn-holo-sheen py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-display text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5" />
                Forger ({selectedCard.craftCost})
              </motion.button>
              <motion.button
                type="button"
                disabled={selectedOwned <= selectedInDeck || selectedOwned === 0}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  const next = disenchantCard(profile, selectedCard.id);
                  if (next) {
                    soundEngine.playMechanicalClick(0.85);
                    onUpdateProfile(next);
                  }
                }}
                className="py-2 rounded-lg bg-slate-900 hover:bg-rose-950 disabled:opacity-40 border border-rose-500/40 text-rose-300 font-display text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Recycler (+{selectedCard.disenchantValue})
              </motion.button>
            </div>

            {onOpenStudio3D && (
              <motion.button
                type="button"
                data-testid="deck-open-studio-3d-btn"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  soundEngine.playHoloSummon(8, false);
                  onOpenStudio3D(previewCard.id);
                }}
                className="w-full py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-400 hover:brightness-110 text-slate-950 font-display text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <Box className="w-4 h-4" />
                Studio Hologramme 3D ({previewCard.name})
              </motion.button>
            )}
          </div>

          {/* Deck Level Curve & Composition Analytics (Modif #14) */}
          <div className="kaiba-panel rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-amber-300 flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                Courbe de Niveaux & Ratio
              </h2>
              <span className="font-mono-num text-xs text-cyan-300">
                {profile.activeDeck.length}M / {profile.extraDeck.length}E
              </span>
            </div>

            {/* Tactical Deck Health & Balance Score (/100) */}
            <div
              data-testid="deck-health-score"
              className="p-2.5 rounded-lg bg-[#080e1c] border border-cyan-500/35 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-cyan-200 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                  Score d’Équilibre Tactique
                </span>
                <span
                  className={`font-mono-num font-black text-xs px-2 py-0.5 rounded ${
                    deckStats.healthScore >= 80
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                      : deckStats.healthScore >= 65
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                  }`}
                >
                  {deckStats.healthScore}/100
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    deckStats.healthScore >= 80
                      ? 'bg-gradient-to-r from-emerald-400 to-cyan-300'
                      : deckStats.healthScore >= 65
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                        : 'bg-gradient-to-r from-rose-500 to-orange-400'
                  }`}
                  style={{ width: `${deckStats.healthScore}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400">{deckStats.healthLabel}</span>
            </div>

            {/* 4-Stage Visual Deck Capacity Stepper */}
            <div className="grid grid-cols-4 gap-1.5 text-center text-[9.5px] font-display font-bold">
              <div
                className={`py-1 rounded border ${
                  profile.activeDeck.length >= 20
                    ? 'bg-emerald-950/60 border-emerald-400/70 text-emerald-200'
                    : 'bg-rose-950/60 border-rose-400/70 text-rose-200'
                }`}
              >
                20 MIN
              </div>
              <div
                className={`py-1 rounded border ${
                  profile.activeDeck.length >= 26 && profile.activeDeck.length <= 32
                    ? 'bg-cyan-950/60 border-cyan-400/70 text-cyan-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                30 OPTIMAL
              </div>
              <div
                className={`py-1 rounded border ${
                  profile.activeDeck.length <= 40
                    ? 'bg-amber-950/50 border-amber-400/60 text-amber-200'
                    : 'bg-rose-950/60 border-rose-400/70 text-rose-200'
                }`}
              >
                40 MAX
              </div>
              <div className="py-1 rounded border bg-indigo-950/60 border-indigo-400/60 text-indigo-200 font-mono-num">
                EXTRA {profile.extraDeck.length}/10
              </div>
            </div>

            {/* Type Ratios */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded bg-[#090f1d] border border-amber-500/30">
                <div className="text-[10px] text-slate-400">Monstres</div>
                <div className="font-mono-num font-bold text-amber-300">{deckStats.monsters}</div>
              </div>
              <div className="p-2 rounded bg-[#090f1d] border border-emerald-500/30">
                <div className="text-[10px] text-slate-400">Magies</div>
                <div className="font-mono-num font-bold text-emerald-300">{deckStats.spells}</div>
              </div>
              <div className="p-2 rounded bg-[#090f1d] border border-fuchsia-500/30">
                <div className="text-[10px] text-slate-400">Pièges</div>
                <div className="font-mono-num font-bold text-fuchsia-300">{deckStats.traps}</div>
              </div>
            </div>

            {/* Animated Level Histogram */}
            <div className="grid grid-cols-4 gap-2 items-end h-20 pt-2">
              {(
                [
                  { label: 'Nv 1-4', count: deckStats.curve.lv1_4, color: 'bg-cyan-400' },
                  { label: 'Nv 5-6', count: deckStats.curve.lv5_6, color: 'bg-amber-400' },
                  { label: 'Nv 7-8', count: deckStats.curve.lv7_8, color: 'bg-orange-400' },
                  { label: 'Dieux/9+', count: deckStats.curve.lv9_plus, color: 'bg-rose-400' },
                ] as const
              ).map((bar) => (
                <div key={bar.label} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="font-mono-num text-[10px] text-slate-300">{bar.count}</span>
                  <div className="w-full bg-slate-900 rounded-t h-12 flex items-end overflow-hidden">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.round((bar.count / deckStats.maxBar) * 100)}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                      className={`w-full ${bar.color}`}
                    />
                  </div>
                  <span className="text-[9px] font-display text-slate-400">{bar.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Shareable Deck Code Export / Import (Pilier 07) */}
          <div className="kaiba-panel rounded-xl p-4 flex flex-col gap-2.5">
            <h2 className="font-display text-sm font-bold text-cyan-200">
              Partage de Deck par Code
            </h2>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleCopyDeckCode}
              className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? 'Code Copié !' : 'Copier le Code de mon Deck'}
            </motion.button>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="Coller un code YGOHN-..."
                aria-label="Code de deck à importer"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#080d19] border border-slate-700 text-xs text-white placeholder-slate-500"
              />
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleImportDeckCode}
                aria-label="Importer le code de deck"
                className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 font-display text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Importer
              </motion.button>
            </div>
            {codeMessage && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[11px] text-amber-300"
              >
                {codeMessage}
              </motion.p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
