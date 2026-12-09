import { motion } from 'motion/react';
import { ArrowLeft, Cpu, Layers, Music, ShieldCheck, Sparkles, Trophy, Users, Volume2 } from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';

interface DesignIdeasModalProps {
  onBack: () => void;
}

const DESIGN_PILLARS = [
  {
    number: '01',
    title: 'Mécaniques de Duel Avancées (Évolution des Règles)',
    icon: Layers,
    points: [
      'Invocations Synchro, Xyz, Lien (Link) & Rituel débloquables chapitre par chapitre pour éviter de submerger les nouveaux joueurs.',
      'Fenêtre de Chaîne interactive (Chain Links CL1 → CL4) avec priorité de réponse sur les Magies Jeu-Rapide et Contre-Pièges.',
      'Synergies d’Attributs & Résonance de Terrain : aligner 3 monstres LUMIÈRE déclenche une Surcharge Holographique (+300 ATK/DEF).',
    ],
  },
  {
    number: '02',
    title: 'Hologrammes 3D Futuristes & Solid-Vision',
    icon: Cpu,
    points: [
      'Shader Fresnel + lignes de balayage + effets de matérialisation par rayon projecteur depuis chaque zone du Disque de Duel.',
      'Fissuration visuelle dynamique des hologrammes : un monstre ayant subi une baisse d’ATK ou un blocage affiche des micro-glitches.',
      'Caméra cinématique optionnelle sur les invocations Boss (Niveau 7+ et Fusions) avec plongée 3D et faisceau énergétique.',
    ],
  },
  {
    number: '03',
    title: 'Collection, Packs & Système de Monétisation Équilibré',
    icon: ShieldCheck,
    points: [
      'Règle d’or Zéro Pay-to-Win : 100 % des cartes compétitives sont forgeables via les Éclats Holo obtenus sur les doublons (>3 exemplaires).',
      'Compteur Pity transparent (Ultra Rare garantie tous les 10 boosters) et probabilités affichées sur chaque pack.',
      'Revenus durables centrés sur le cosmétique : arènes 3D thématiques, protège-cartes animés, compagnons holographiques et Passe Saison éthique.',
    ],
  },
  {
    number: '04',
    title: 'Multijoueur Fluide & Modes Compétitifs',
    icon: Trophy,
    points: [
      'Architecture serveur autoritaire WebSocket (anti-triche, reconnexion automatique en 30s, horloge par tour type échecs).',
      'Mode Draft / Arène Scellée hebdomadaire : tout le monde construit son deck à partir de 6 boosters tirés sur le moment (égalité totale).',
      'Tag Duels 2v2 coopératifs et Tournois de Week-end à 8 joueurs avec tableau à élimination directe et spectateurs 3D.',
    ],
  },
  {
    number: '05',
    title: 'Mode Histoire Vivant & Exploration de Carte',
    icon: Sparkles,
    points: [
      'Districts interconnectés avec cycles jour/nuit, quêtes annexes, énigmes de « Duel Puzzle » (gagner en 1 seul tour imposé).',
      'Système de réputation auprès des factions (Académie Azur, Ordre des Arcanes, Forge Cyber) débloquant des cartes signatures.',
      'Boss de raid narratifs dotés de règles spéciales de terrain (ex : double pioche ou terrain magnétique changeant chaque tour).',
    ],
  },
  {
    number: '06',
    title: 'Sound Design Mécanique & Résonances Holographiques',
    icon: Volume2,
    points: [
      'Signature sonore double : cliquetis mécaniques du Disque de Duel + harmoniques FM cristallines proportionnelles à l’ATK/Niveau.',
      'Musique adaptative en couches : basse calme en Main Phase, percussions tendues en Battle Phase, thème héroïque sous 2000 LP.',
      'Spatialisation stéréo 3D : les attaques traversent le panorama gauche/droite selon la zone de terrain ciblée.',
    ],
  },
  {
    number: '07',
    title: 'Communauté, Guildes & Replays Partageables',
    icon: Users,
    points: [
      'Clubs de Duellistes permettant d’échanger des cartes Communes/Rares et de partager des listes de Decks par code.',
      'Enregistrement léger des duels (liste d’actions JSON) permettant de rejouer n’importe quel combat en 3D et d’étudier les erreurs.',
      'Mode Coach Tactique post-match analysant la courbe de niveaux (ratio Lv1-4 vs Sacrifices) et les tours clés.',
    ],
  },
  {
    number: '08',
    title: 'Audio & Feedback Tactile Haute Précision',
    icon: Music,
    points: [
      'Micro-hitstop de 50 ms et secousse caméra amortie sur les coups critiques (>2000 dommages LP).',
      'Voix synthétisées ou annonces textuelles rapides des phases et chaînes pour un rythme nerveux sans temps mort.',
      'Accessibilité complète : raccourcis clavier, mode contraste élevé et réduction de mouvement respectée.',
    ],
  },
];

export function DesignIdeasModal({ onBack }: DesignIdeasModalProps) {
  return (
    <div className="relative min-h-screen w-full bg-[#0b1018] text-slate-100 flex flex-col overflow-x-hidden">
      <MenuAmbientBackdrop variant="gold" showMagicCircle={false} />

      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 py-4 bg-[#0b1120]/90 border-b border-slate-800"
      >
        <div className="flex items-center gap-4">
          <motion.button
            type="button"
            whileHover={{ scale: 1.04, x: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              soundEngine.playMechanicalClick(0.9);
              onBack();
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour au QG
          </motion.button>
          <div>
            <h1 className="font-display text-xl font-bold text-amber-300">
              Atelier Game Design — Architecture & Idées d’Extension
            </h1>
            <p className="text-xs text-slate-400">
              Feuille de route complète pour enrichir votre jeu Yu-Gi-Oh! Holo-Nexus
            </p>
          </div>
        </div>
      </motion.div>

      <div className="relative z-10 flex-1 p-6 max-w-[1360px] w-full mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {DESIGN_PILLARS.map((pillar, i) => {
            const Icon = pillar.icon;
            return (
              <motion.section
                key={pillar.number}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.055, type: 'spring', stiffness: 300, damping: 24 }}
                whileHover={{ y: -4, borderColor: 'rgba(250, 204, 21, 0.45)' }}
                className="bg-[#0f1726]/95 border border-slate-800 rounded-xl p-5 flex flex-col gap-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-mono-num text-amber-300">
                      {pillar.number}. Pilier de conception
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-100">
                      {pillar.title}
                    </h2>
                  </div>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed pl-1">
                  {pillar.points.map((pt, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-cyan-400 shrink-0">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </motion.section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
