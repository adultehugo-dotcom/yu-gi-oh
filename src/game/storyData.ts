import { createInitialDuelState } from './duelEngine';
import { ArenaSkinId, DuelPuzzleDef, DuelState, StoryDuelistNode } from './types';

export const STORY_NODES: StoryDuelistNode[] = [
  {
    id: 'story_joey',
    chapter: 1,
    name: 'Joey Wheeler',
    title: 'Duelliste de Domino City',
    locationName: 'Port du Royaume des Duellistes',
    faction: 'battle_city',
    x: 16,
    y: 70,
    difficulty: 'Initié',
    accentColor: '#f43f5e',
    avatarCardId: 'dragon_noir_yeux_rouges',
    loreIntro:
      'Sur les quais de Domino City, Joey calibre son tout nouveau Disque de Duel KaibaCorp avant d’embarquer pour le tournoi.',
    preDuelDialogue:
      '« Hé ! Montre-moi ce que vaut ton Deck face à mon Dragon Noir aux Yeux Rouges et mon Magicien du Temps ! »',
    victoryDialogue:
      '« Bien joué ! T’as vraiment le cœur des cartes avec toi. Prends mon Dragon Millénaire pour la suite ! »',
    rewardGems: 220,
    rewardCardId: 'dragon_millenaire',
    specialRule: 'NONE',
    deckIds: [
      'dragon_noir_yeux_rouges',
      'magicien_du_temps',
      'bebe_dragon',
      'bebe_dragon',
      'gearfried',
      'gearfried',
      'boeuf_combat',
      'boeuf_combat',
      'garde_celte',
      'garde_celte',
      'soldat_pingouin',
      'kuriboh',
      'pot_de_cupidite',
      'polymerisation',
      'hache_du_desespoir',
      'hache_du_desespoir',
      'typhon_espace_mystique',
      'kunai_avec_chaine',
      'kunai_avec_chaine',
      'appel_etre_hante',
    ],
    extraDeckIds: ['dragon_millenaire', 'spadassin_flammes'],
  },
  {
    id: 'story_mai',
    chapter: 2,
    name: 'Mai Valentine',
    title: 'Stratège des Cieux',
    locationName: 'Falaises du Royaume',
    faction: 'battle_city',
    x: 34,
    y: 44,
    difficulty: 'Tacticien',
    accentColor: '#a855f7',
    avatarCardId: 'soldat_gemini',
    loreIntro:
      'Au sommet des falaises venteuses, Mai perfectionne ses combos de contrôle et de pioche rapide pour dominer Battle City.',
    preDuelDialogue:
      '« Un duel se gagne avant même la première attaque. Voyons si tes hologrammes résistent à ma stratégie ! »',
    victoryDialogue:
      '« Impressionnant… Tu maîtrises tes chaînes de pièges mieux que la plupart des finalistes. »',
    rewardGems: 260,
    rewardCardId: 'epees_revelation',
    specialRule: 'NONE',
    requiredPrevId: 'story_joey',
    deckIds: [
      'magicienne_tenebres',
      'crane_invoque',
      'soldat_gemini',
      'soldat_gemini',
      'raider_vorse',
      'genie_lampe',
      'elfe_mystique',
      'elfe_mystique',
      'insecte_mangeur_hommes',
      'soldat_pingouin',
      'robot_synchronique',
      'pierre_blanche_legende',
      'pot_de_cupidite',
      'epees_revelation',
      'monster_reborn',
      'hache_du_desespoir',
      'typhon_espace_mystique',
      'force_de_miroir',
      'cylindre_magique',
      'trappe',
    ],
    extraDeckIds: ['dragon_rose_noire', 'numero_39_utopie'],
  },
  {
    id: 'story_pegasus',
    chapter: 3,
    name: 'Maximilien Pegasus',
    title: 'Créateur de Duel Monsters',
    locationName: 'Château de Pegasus',
    faction: 'millennium',
    x: 54,
    y: 26,
    difficulty: 'Maître',
    accentColor: '#f59e0b',
    avatarCardId: 'exodia_tete',
    loreIntro:
      'Dans la grande salle du château, Pegasus active un champ spécial Double Pioche qui accélère les combos et les pièges.',
    preDuelDialogue:
      '« Bienvenue dans mon château, cher duelliste ! Avec l’Œil du Millénaire et la règle Double Pioche, voyons comment vous réagissez ! »',
    victoryDialogue:
      '« Magnifique ! Votre lecture de jeu surpasse même mes projections holographiques. »',
    rewardGems: 320,
    rewardCardId: 'jinzo',
    specialRule: 'DOUBLE_DRAW',
    specialRuleLabel: 'Boss Raid : Double Pioche (2 cartes par tour)',
    requiredPrevId: 'story_mai',
    deckIds: [
      'magicien_sombre',
      'crane_invoque',
      'crane_invoque',
      'jinzo',
      'raider_vorse',
      'genie_lampe',
      'genie_lampe',
      'sangan',
      'insecte_mangeur_hommes',
      'elfe_mystique',
      'kuriboh',
      'pot_de_cupidite',
      'trou_noir',
      'yami',
      'monster_reborn',
      'epees_revelation',
      'force_de_miroir',
      'cylindre_magique',
      'trappe',
      'appel_etre_hante',
    ],
    extraDeckIds: ['paladin_tenebres', 'lienkuriboh'],
  },
  {
    id: 'story_kaiba',
    chapter: 4,
    name: 'Seto Kaiba',
    title: 'PDG de KaibaCorp',
    locationName: 'Tour KaibaCorp — Battle City',
    faction: 'kaibacorp',
    x: 72,
    y: 56,
    difficulty: 'Élite',
    accentColor: '#22d3ee',
    avatarCardId: 'dragon_blanc_yeux_bleus',
    loreIntro:
      'Au sommet de la tour KaibaCorp, Seto Kaiba déploie ses trois Dragons Blancs, le Rituel du Dragon Blanc et Obelisk le Tourmenteur.',
    preDuelDialogue:
      '« Les mythes ne m’intéressent pas. Seule la puissance absolue de mon Dragon Blanc et d’Obelisk décidera de ce duel ! »',
    victoryDialogue:
      '« Hmph… Tu as su briser ma formation draconique. Prends cette relique — la prochaine fois, je ne te laisserai aucune ouverture ! »',
    rewardGems: 400,
    rewardCardId: 'obelisk_tourmenteur',
    specialRule: 'NONE',
    requiredPrevId: 'story_pegasus',
    deckIds: [
      'dragon_blanc_yeux_bleus',
      'dragon_blanc_yeux_bleus',
      'obelisk_tourmenteur',
      'paladin_dragon_blanc',
      'rituel_dragon_blanc',
      'dragon_alexandrite',
      'dragon_alexandrite',
      'raider_vorse',
      'raider_vorse',
      'genie_lampe',
      'seigneur_des_d',
      'boeuf_combat',
      'pierre_blanche_legende',
      'pot_de_cupidite',
      'raigeki',
      'polymerisation',
      'montagne',
      'hache_du_desespoir',
      'monster_reborn',
      'force_de_miroir',
      'trappe',
    ],
    extraDeckIds: ['dragon_ultime_yeux_bleus', 'numero_39_utopie', 'dragon_poussiere_etoile'],
  },
  {
    id: 'story_yugi',
    chapter: 5,
    name: 'Yami Yugi',
    title: 'Roi des Jeux · Pharaon',
    locationName: 'Dirigeable Final Battle City',
    faction: 'millennium',
    x: 86,
    y: 28,
    difficulty: 'Légende',
    accentColor: '#facc15',
    avatarCardId: 'slifer_dragon_ciel',
    loreIntro:
      'À bord du dirigeable final de Battle City, le Champ Magnétique du Millénaire alterne chaque tour les Attributs surchargés (+500 ATK/DEF) !',
    preDuelDialogue:
      '« C’est l’heure du duel ultime ! Montre-moi la confiance que tu places dans ton Deck face à Slifer et au Magicien Sombre ! »',
    victoryDialogue:
      '« Extraordinaire ! Tu es devenu un véritable Roi des Jeux. Slifer le Dragon du Ciel reconnaît désormais ta valeur ! »',
    rewardGems: 550,
    rewardCardId: 'slifer_dragon_ciel',
    specialRule: 'MAGNETIC_FIELD',
    specialRuleLabel: 'Boss Raid : Champ Magnétique (+500 ATK/DEF sur l’Attribut actif chaque tour)',
    requiredPrevId: 'story_kaiba',
    deckIds: [
      'slifer_dragon_ciel',
      'magicien_sombre',
      'magicien_sombre',
      'soldat_lustre_noir',
      'rituel_lustre_noir',
      'magicienne_tenebres',
      'buster_blader',
      'crane_invoque',
      'chevalier_gaia',
      'soldat_gemini',
      'elfe_mystique',
      'kuriboh',
      'robot_synchronique',
      'pot_de_cupidite',
      'trou_noir',
      'polymerisation',
      'monster_reborn',
      'yami',
      'epees_revelation',
      'force_de_miroir',
      'cylindre_magique',
    ],
    extraDeckIds: ['paladin_tenebres', 'dragon_poussiere_etoile', 'decodeur_bavard'],
  },
];

// =========================================================================
// 3 PLAYABLE 1-TURN DUEL PUZZLES (Pilier 05)
// =========================================================================
export const DUEL_PUZZLES: DuelPuzzleDef[] = [
  {
    id: 'puzzle_exodia_finish',
    title: 'Puzzle 1 : Le Sceau d’Exodia',
    subtitle: 'Réunissez les 5 pièces d’Exodia en 1 seul tour !',
    difficulty: 'Tactique',
    rewardGems: 200,
    hint: 'Invoquez Sangan pour chercher une pièce d’Exodia dans le Deck, puis activez Pot de Cupidité pour piocher la dernière !',
    x: 26,
    y: 80,
    buildState: (playerName: string, arenaSkin: ArenaSkinId): DuelState => {
      const base = createInitialDuelState({
        playerName,
        playerDeck: ['exodia_jambe_gauche', 'exodia_jambe_droite', 'kuriboh'],
        playerExtraDeck: [],
        opponentName: 'Gardien du Puzzle',
        opponentTitle: 'Énigme d’Exodia',
        opponentDeck: ['boeuf_combat', 'genie_lampe', 'elfe_mystique'],
        opponentExtraDeck: [],
        mode: 'PUZZLE',
        arenaSkin,
        skipShuffle: true,
      });
      base.puzzleId = 'puzzle_exodia_finish';
      base.puzzleTitle = 'Puzzle 1 : Le Sceau d’Exodia (Gagnez en 1 tour !)';
      base.puzzleMaxTurn = 1;
      base.players.player.lp = 1000;
      base.players.opponent.lp = 8000;
      base.players.player.hand = [
        { instanceId: 'pz1_h1', cardId: 'exodia_tete' },
        { instanceId: 'pz1_h2', cardId: 'exodia_bras_droit' },
        { instanceId: 'pz1_h3', cardId: 'exodia_bras_gauche' },
        { instanceId: 'pz1_h4', cardId: 'sangan' },
        { instanceId: 'pz1_h5', cardId: 'pot_de_cupidite' },
      ];
      base.players.player.deck = [
        { instanceId: 'pz1_d1', cardId: 'exodia_jambe_droite' },
        { instanceId: 'pz1_d2', cardId: 'exodia_jambe_gauche' },
        { instanceId: 'pz1_d3', cardId: 'kuriboh' },
      ];
      base.players.opponent.monsters[2] = {
        instanceId: 'pz1_om1',
        cardId: 'dragon_ultime_yeux_bleus',
        position: 'ATK',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 2,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      return base;
    },
  },
  {
    id: 'puzzle_synchro_pierce',
    title: 'Puzzle 2 : Explosion Synchro',
    subtitle: 'Invoquez Dragon Rose Noire pour balayer le terrain et achever l’adversaire !',
    difficulty: 'Expert',
    rewardGems: 260,
    hint: 'Invoquez Robot Synchronique (Syntoniseur Nv 3) pour l’associer à Gearfried (Nv 4) → Synchro Dragon Rose Noire détruit les murs adverses → passez en Battle Phase et attaquez directement !',
    x: 56,
    y: 66,
    buildState: (playerName: string, arenaSkin: ArenaSkinId): DuelState => {
      const base = createInitialDuelState({
        playerName,
        playerDeck: ['kuriboh', 'elfe_mystique'],
        playerExtraDeck: ['dragon_rose_noire'],
        opponentName: 'Simulacre KaibaCorp',
        opponentTitle: 'Énigme Synchro',
        opponentDeck: ['boeuf_combat'],
        opponentExtraDeck: [],
        mode: 'PUZZLE',
        arenaSkin,
        skipShuffle: true,
      });
      base.puzzleId = 'puzzle_synchro_pierce';
      base.puzzleTitle = 'Puzzle 2 : Explosion Synchro (Gagnez en 1 tour !)';
      base.puzzleMaxTurn = 1;
      base.players.player.lp = 1200;
      base.players.opponent.lp = 2400;
      base.players.player.hand = [
        { instanceId: 'pz2_h1', cardId: 'robot_synchronique' },
      ];
      base.players.player.monsters[2] = {
        instanceId: 'pz2_pm1',
        cardId: 'gearfried',
        position: 'ATK',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      base.players.opponent.monsters[1] = {
        instanceId: 'pz2_om1',
        cardId: 'dragon_blanc_yeux_bleus',
        position: 'ATK',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      base.players.opponent.monsters[3] = {
        instanceId: 'pz2_om2',
        cardId: 'elfe_mystique',
        position: 'DEF',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      return base;
    },
  },
  {
    id: 'puzzle_god_obelisk',
    title: 'Puzzle 3 : La Colère d’Obelisk',
    subtitle: 'Invoquez un Dieu Égyptien par 3 Sacrifices et infligez 4000 LP en un coup !',
    difficulty: 'Maître',
    rewardGems: 320,
    hint: 'Activez Monster Reborn pour ramener un 3ᵉ monstre sur votre terrain, sacrifiez vos 3 monstres pour Invoquer Obelisk le Tourmenteur (qui détruit les défenses ≤2000 ATK), puis attaquez directement !',
    x: 80,
    y: 74,
    buildState: (playerName: string, arenaSkin: ArenaSkinId): DuelState => {
      const base = createInitialDuelState({
        playerName,
        playerDeck: ['kuriboh'],
        playerExtraDeck: [],
        opponentName: 'Ombre du Pharaon',
        opponentTitle: 'Énigme Divine',
        opponentDeck: ['boeuf_combat'],
        opponentExtraDeck: [],
        mode: 'PUZZLE',
        arenaSkin,
        skipShuffle: true,
      });
      base.puzzleId = 'puzzle_god_obelisk';
      base.puzzleTitle = 'Puzzle 3 : La Colère d’Obelisk (Gagnez en 1 tour !)';
      base.puzzleMaxTurn = 1;
      base.players.player.lp = 800;
      base.players.opponent.lp = 4000;
      base.players.player.hand = [
        { instanceId: 'pz3_h1', cardId: 'monster_reborn' },
        { instanceId: 'pz3_h2', cardId: 'obelisk_tourmenteur' },
      ];
      base.players.player.graveyard = [
        { instanceId: 'pz3_g1', cardId: 'garde_celte' },
      ];
      base.players.player.monsters[1] = {
        instanceId: 'pz3_pm1',
        cardId: 'kuriboh',
        position: 'DEF',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      base.players.player.monsters[3] = {
        instanceId: 'pz3_pm2',
        cardId: 'bebe_dragon',
        position: 'DEF',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      base.players.opponent.monsters[2] = {
        instanceId: 'pz3_om1',
        cardId: 'elfe_mystique',
        position: 'DEF',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: false,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      return base;
    },
  },
];
