import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Coins,
  Gift,
  Palette,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { ALL_CARDS, BOOSTER_PACKS, getCard } from '../game/cardDatabase';
import {
  COSMETIC_SHOP_ITEMS,
  CosmeticShopItem,
  OpenedCardResult,
  buyOrEquipCosmetic,
  claimQuest,
  openBoosterPack,
} from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import { BoosterPackDef, PlayerProfile } from '../game/types';
import { CardArtwork } from './CardArtwork';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';
import { PackOpeningCeremony } from './PackOpeningCeremony';

interface PackShopViewProps {
  profile: PlayerProfile;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onBack: () => void;
}

type ShopTab = 'BOOSTERS' | 'COSMETICS' | 'QUESTS';

export function PackShopView({ profile, onUpdateProfile }: PackShopViewProps) {
  const [tab, setTab] = useState<ShopTab>('BOOSTERS');

  // Full-Screen Interactive Zipper Booster Opening Ceremony State
  const [openingPack, setOpeningPack] = useState<BoosterPackDef | null>(null);
  const [pendingResult, setPendingResult] = useState<{
    cards: OpenedCardResult[];
    triggeredPity: boolean;
  } | null>(null);
  const [ceremonyKey, setCeremonyKey] = useState(0);

  const handleBuyPack = (pack: BoosterPackDef) => {
    const res = openBoosterPack(profile, pack.id);
    if (!res) return;
    soundEngine.playMechanicalClick(1.18);
    onUpdateProfile(res.profile);
    setOpeningPack(pack);
    setPendingResult({ cards: res.cards, triggeredPity: res.triggeredPity });
    setCeremonyKey((k) => k + 1);
  };

  const closeCeremony = () => {
    setOpeningPack(null);
    setPendingResult(null);
  };

  const handleCosmeticAction = (item: CosmeticShopItem) => {
    const next = buyOrEquipCosmetic(profile, item);
    if (!next) return;
    soundEngine.playMechanicalClick(1.15);
    onUpdateProfile(next);
  };

  const canReopenSamePack = openingPack ? profile.gems >= openingPack.costGems : false;

  return (
    <div className="relative flex-1 w-full bg-[#070a12] text-slate-100 flex flex-col overflow-x-hidden">
      {!openingPack && <MenuAmbientBackdrop variant="prism" />}

      {/* Page Sub-Header */}
      <div className="relative z-10 px-6 pt-5 pb-1 max-w-[1380px] w-full mx-auto flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-amber-300">
            Boutique KaibaCorp & Boosters Globaux ({ALL_CARDS.length} Cartes)
          </h1>
          <p className="text-xs text-slate-300">
            100 % du catalogue global dans chaque booster · Tirage trié par rareté (N → FAN) · Seuls les taux de drop varient
          </p>
        </div>
      </div>

      {/* Navigation Tabs with Animated Sliding Highlight */}
      <div className="relative z-10 px-6 pt-4 flex flex-wrap items-center justify-between gap-4 max-w-[1380px] w-full mx-auto">
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'BOOSTERS', label: 'Boosters Classiques', icon: Gift },
              { id: 'COSMETICS', label: 'Arènes, Protège-Cartes & Compagnons 3D', icon: Palette },
              { id: 'QUESTS', label: 'Quêtes & Passe Saison', icon: Star },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <motion.button
                key={t.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  soundEngine.playMechanicalClick(1.0);
                  setTab(t.id);
                }}
                className={`relative px-4 py-2 rounded-lg font-display text-xs sm:text-sm font-bold flex items-center gap-2 border cursor-pointer transition-colors ${
                  active
                    ? 'text-slate-950 border-amber-200'
                    : 'bg-[#0e1526]/90 text-slate-300 border-slate-700 hover:border-amber-500/50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="shop-active-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_18px_rgba(250,204,21,0.4)]"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Transparent Pity Meter */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          className="px-3.5 py-1.5 rounded-lg bg-[#0d1424]/90 border border-amber-500/35 flex items-center gap-3 text-xs"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-slate-300">
            Pity UR/SHR Garantie :{' '}
            <strong className="font-mono-num text-amber-300">{profile.pityCounter} / 10</strong>
          </span>
        </motion.div>
      </div>

      {/* Main Animated Tab Content */}
      {!openingPack && (
      <main className="relative z-10 flex-1 p-6 max-w-[1380px] w-full mx-auto">
        <AnimatePresence mode="wait">
          {tab === 'BOOSTERS' && (
            <motion.div
              key="tab-boosters"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5"
            >
              {BOOSTER_PACKS.map((pack, idx) => {
                const cover = getCard(pack.coverCardId);
                const canAfford = profile.gems >= pack.costGems;
                return (
                  <motion.article
                    key={pack.id}
                    initial={{ opacity: 0, y: 26, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: idx * 0.08,
                      type: 'spring',
                      stiffness: 300,
                      damping: 24,
                    }}
                    whileHover={{ y: -8, scale: 1.02 }}
                    className="millennium-frame rounded-xl p-4 flex flex-col justify-between gap-4 group transition-shadow hover:shadow-[0_18px_42px_rgba(234,179,8,0.22)]"
                  >
                    <div>
                      {/* Metallic Booster Sachet Preview with Foil Shimmer & Float */}
                      <div
                        className="relative h-56 rounded-lg overflow-hidden border-2 mb-3 flex flex-col justify-between p-3 foil-ur"
                        style={{
                          borderColor: pack.accentHex,
                          background: `linear-gradient(155deg, ${pack.accentHex}38 0%, #090e1b 65%, #161006 100%)`,
                        }}
                      >
                        <div className="relative z-10 flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-wider text-amber-200">
                          <span>YU-GI-OH! DUEL MONSTERS</span>
                          <span>{pack.cardsPerPack} CARTES</span>
                        </div>
                        <motion.div
                          whileHover={{ scale: 1.07, rotate: -1.5 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                          className="relative z-10 h-36 w-36 mx-auto rounded-md overflow-hidden border-2 border-amber-400/80 shadow-[0_0_24px_rgba(250,204,21,0.3)] animate-levitate-gentle"
                        >
                          <CardArtwork card={cover} className="w-full h-full" />
                        </motion.div>
                        <div className="relative z-10 text-center font-display text-xs font-black text-white truncate">
                          {pack.name}
                        </div>
                      </div>

                      <h2 className="font-display text-base font-bold text-amber-200 group-hover:text-amber-300 transition-colors">
                        {pack.name}
                      </h2>
                      <p className="text-xs text-cyan-300 font-medium mt-0.5">{pack.subtitle}</p>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{pack.description}</p>

                      {/* Transparent Odds Table (6 rarities: N -> R -> SR -> UR -> SHR -> FAN) */}
                      <div className="mt-3 grid grid-cols-6 gap-1 text-center text-[10px] font-mono-num">
                        {(['N', 'R', 'SR', 'UR', 'SHR', 'FAN'] as const).map((rar) => (
                          <div
                            key={rar}
                            className={`py-1 rounded border ${
                              rar === 'FAN'
                                ? 'bg-emerald-950/60 border-emerald-500/45'
                                : rar === 'SHR'
                                  ? 'bg-fuchsia-950/50 border-fuchsia-500/40'
                                  : 'bg-[#090f1d] border-slate-800'
                            }`}
                          >
                            <div
                              className={
                                rar === 'FAN'
                                  ? 'text-emerald-300 font-bold'
                                  : rar === 'SHR'
                                    ? 'text-fuchsia-300 font-bold'
                                    : 'text-slate-400'
                              }
                            >
                              {rar}
                            </div>
                            <div
                              className={`font-bold ${
                                rar === 'FAN'
                                  ? 'text-emerald-200'
                                  : rar === 'SHR'
                                    ? 'text-fuchsia-200'
                                    : 'text-amber-300'
                              }`}
                            >
                              {pack.dropRates[rar]}%
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      disabled={!canAfford}
                      whileHover={canAfford ? { scale: 1.03 } : undefined}
                      whileTap={canAfford ? { scale: 0.96 } : undefined}
                      onClick={() => handleBuyPack(pack)}
                      className="btn-holo-sheen w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-40 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Coins className="w-4 h-4" />
                      Ouvrir ({pack.costGems} Gemmes)
                    </motion.button>
                  </motion.article>
                );
              })}
            </motion.div>
          )}

          {tab === 'COSMETICS' && (
            <motion.div
              key="tab-cosmetics"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            >
              {COSMETIC_SHOP_ITEMS.map((item, idx) => {
                const owned =
                  item.kind === 'ARENA'
                    ? profile.unlockedArenas.includes(item.skinId as never)
                    : item.kind === 'SLEEVE'
                      ? profile.unlockedSleeves.includes(item.skinId as never)
                      : item.kind === 'COMPANION'
                        ? profile.unlockedCompanions.includes(item.skinId as never)
                        : (profile.unlockedTitles ?? ['initie_domino']).includes(item.skinId as never);
                const equipped =
                  item.kind === 'ARENA'
                    ? profile.equippedArena === item.skinId
                    : item.kind === 'SLEEVE'
                      ? profile.equippedSleeve === item.skinId
                      : item.kind === 'COMPANION'
                        ? profile.equippedCompanion === item.skinId
                        : (profile.equippedTitle ?? 'initie_domino') === item.skinId;
                const canAfford = profile.gems >= item.costGems;

                return (
                  <motion.article
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.055, type: 'spring', stiffness: 310, damping: 24 }}
                    whileHover={{ y: -5, scale: 1.015 }}
                    className="kaiba-panel rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-amber-400/60 transition-colors"
                  >
                    <div>
                      <div
                        className={`relative h-28 rounded-lg bg-gradient-to-br ${item.previewGradient} border border-white/15 mb-3 flex items-end justify-between p-2.5 overflow-hidden foil-sr`}
                      >
                        <span className="relative z-10 px-2 py-0.5 rounded bg-black/70 text-[10px] font-display font-bold text-amber-200 uppercase">
                          {item.kind === 'ARENA'
                            ? 'Arène 3D'
                            : item.kind === 'SLEEVE'
                              ? 'Dos Officiel Yu-Gi-Oh!'
                              : item.kind === 'COMPANION'
                                ? 'Compagnon 3D'
                                : 'Titre Battle City'}
                        </span>
                        {item.kind === 'SLEEVE' && (
                          <img
                            src="/yugioh_card_back.jpg"
                            alt="Dos officiel Yu-Gi-Oh!"
                            onError={(e) => {
                              const t = e.currentTarget;
                              if (t.src !== 'https://images.ygoprodeck.com/images/cards/back_high.jpg') {
                                t.src = 'https://images.ygoprodeck.com/images/cards/back_high.jpg';
                              }
                            }}
                            className="relative z-10 w-14 h-20 rounded border border-amber-300 object-cover shadow-lg"
                          />
                        )}
                      </div>
                      <h2 className="font-display text-base font-bold text-white">{item.name}</h2>
                      <p className="text-xs text-slate-300 mt-1">{item.description}</p>
                    </div>

                    <motion.button
                      type="button"
                      disabled={!owned && !canAfford}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleCosmeticAction(item)}
                      className={`w-full py-2 rounded-lg font-display text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                          : owned
                            ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200'
                            : 'btn-holo-sheen bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-4 h-4" /> Équipé
                        </>
                      ) : owned ? (
                        'Équiper'
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" /> Débloquer ({item.costGems} Gemmes)
                        </>
                      )}
                    </motion.button>
                  </motion.article>
                );
              })}
            </motion.div>
          )}

          {tab === 'QUESTS' && (
            <motion.div
              key="tab-quests"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <section className="millennium-frame rounded-xl p-5 flex flex-col gap-3">
                <h2 className="font-display text-lg font-bold text-amber-300">
                  Missions Quotidiennes du Duelliste
                </h2>
                {profile.dailyQuests.map((q, idx) => {
                  const done = q.progress >= q.target;
                  return (
                    <motion.div
                      key={q.id}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className="p-3.5 rounded-lg bg-[#0b1326] border border-slate-800 flex items-center justify-between gap-4 hover:border-amber-500/40 transition-colors"
                    >
                      <div>
                        <div className="font-display text-sm font-bold text-white">{q.title}</div>
                        <div className="text-xs font-mono-num text-cyan-300 mt-0.5">
                          Progression : {q.progress} / {q.target} · Récompense : +{q.rewardGems} Gemmes
                        </div>
                      </div>
                      <motion.button
                        type="button"
                        disabled={!done || q.claimed}
                        whileHover={done && !q.claimed ? { scale: 1.06 } : undefined}
                        whileTap={done && !q.claimed ? { scale: 0.94 } : undefined}
                        onClick={() => {
                          soundEngine.playPackReveal('SR');
                          onUpdateProfile(claimQuest(profile, q.id));
                        }}
                        className={`px-3.5 py-1.5 rounded-lg font-display text-xs font-black whitespace-nowrap cursor-pointer ${
                          q.claimed
                            ? 'bg-slate-800 text-slate-500'
                            : done
                              ? 'btn-holo-sheen bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-900 border border-slate-700 text-slate-400'
                        }`}
                      >
                        {q.claimed ? 'Récupéré' : done ? 'Récupérer' : 'En cours'}
                      </motion.button>
                    </motion.div>
                  );
                })}
              </section>

              <section className="kaiba-panel rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-cyan-200">
                    Passe Saison Éthique — Palier {profile.seasonPassTier}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Chaque duel et chaque booster vous fait gagner de l’XP Saison. Chaque palier atteint vous offre +100 Gemmes gratuites !
                  </p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-mono-num text-amber-300 mb-1">
                      <span>Palier {profile.seasonPassTier}</span>
                      <span>{profile.seasonPassXp} / 100 XP</span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-900 border border-cyan-500/40 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${profile.seasonPassXp}%` }}
                        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full bg-gradient-to-r from-cyan-400 to-amber-400"
                      />
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#080f1e] border border-slate-800 text-xs text-slate-300">
                  <strong className="text-amber-300">Promesse Zéro Pay-to-Win :</strong> Les cartes en double (&gt;3 exemplaires) sont automatiquement converties en Éclats Holo pour forger n’importe quel Dieu Égyptien, Dragon Blanc ou Magicien Sombre.
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      )}

      {/* =================================================================== */}
      {/* FULL-SCREEN INTERACTIVE ZIPPER BOOSTER OPENING STAGE */}
      {/* =================================================================== */}
      <AnimatePresence>
        {openingPack && pendingResult && (
          <PackOpeningCeremony
            key={ceremonyKey}
            pack={openingPack}
            cards={pendingResult.cards}
            triggeredPity={pendingResult.triggeredPity}
            sleeve={profile.equippedSleeve}
            canReopen={canReopenSamePack}
            onReopen={() => handleBuyPack(openingPack)}
            onClose={closeCeremony}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
