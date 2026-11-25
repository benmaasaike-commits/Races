/**
 * LevelDefinitions
 * Complete definitions for all 5 playable levels in RACES:
 * 1. Desk (Introductory Circuit)
 * 2. Bedroom (Stunt Circuit)
 * 3. Living Room (Sofa & Coffee Table Circuit)
 * 4. Kitchen (Fast Slippery Tile & Slalom)
 * 5. Whole House (Multi-Room Flagship Grand Tour)
 */

export const LEVEL_DEFINITIONS = [
  {
    id: 'desk',
    order: 1,
    name: 'Study Desk',
    world: 'Study Room',
    subtitle: 'Desktop Coaster Circuit',
    description:
      'Introductory precision circuit weaving over a mechanical keyboard, mouse mat, laptop stand, and stationery hazards.',
    difficulty: 'EASY',
    laps: 3,
    themeColor: '#ff7a1a',
    unlockRequirements: { type: 'starter', label: 'Unlocked from Start' },
    rewards: {
      baseCoins: 80,
      firstPlaceBonus: 60,
      perStarCoins: 25,
      unlocksNextLevel: 'bedroom',
    },
    splineType: 'desk_json',
    worldBounds: { width: 1.16, depth: 0.68, floor_y: 0.0 },
    trackWidth: 0.022,
    startFinishLapP: 0.0,
    sectors: [
      { id: 1, name: 'BoYata Z-Ascent' },
      { id: 2, name: 'Ginger Cat Helix' },
      { id: 3, name: 'Notebook Chute' },
      { id: 4, name: 'Key-Light Corkscrew' },
      { id: 5, name: 'Mouse Mat Hairpin' },
      { id: 6, name: 'G915 Straightaway' },
    ],
    // Mapped by normalized lapProgress [0..1] measured forward from Start/Finish
    surfaceByLapP: (p) => {
      if (p > 0.05 && p < 0.16) return 'paper';
      if (p > 0.16 && p < 0.29) return 'metal';
      if (p > 0.43 && p < 0.54) return 'wood';
      if (p > 0.78 && p < 0.91) return 'rubber';
      return 'plastic';
    },
    jumpByLapP: (p) => {
      if (p > 0.11 && p < 0.145) return 0.72; // Desk notebook ramp launch
      if (p > 0.64 && p < 0.675) return 0.65; // Key-light exit hop
      return 0;
    },
    boostPadsLapP: [0.06, 0.56, 0.93],
    checkpointsLapP: [0.18, 0.36, 0.56, 0.76, 0.92],
    shortcuts: [
      {
        id: 'desk_ruler_bridge',
        name: 'Ruler Bridge Cut',
        entryLapP: 0.75,
        exitLapP: 0.88,
        entrySide: -1, // Steer Left (inside) toward notebook bridge
        lateralOffsetDelta: -0.024,
        riskLabel: 'Narrow Ruler Bridge',
        colorHex: 0x22d3ee,
      },
    ],
    hazards: [
      { id: 'desk_domino_1', type: 'prop_cluster', lapP: 0.07, lateral: 0.003, label: 'Stationery Stack' },
      { id: 'desk_pen_roll', type: 'rolling', lapP: 0.46, lateral: -0.002, label: 'Loose Gel Pen', radius: 0.011 },
      { id: 'desk_eraser', type: 'bumper', lapP: 0.83, lateral: 0.003, label: 'Rubber Eraser', radius: 0.011 },
    ],
    collectibleLapPs: [
      { id: 'desk_c1', lapP: 0.125, lateral: 0.0, height: 0.014, type: 'star' },
      { id: 'desk_c2', lapP: 0.24, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'desk_c3', lapP: 0.39, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'desk_c4', lapP: 0.53, lateral: 0.0, height: 0.006, type: 'star' },
      { id: 'desk_c5', lapP: 0.66, lateral: 0.0, height: 0.013, type: 'coin' },
      { id: 'desk_c6', lapP: 0.815, lateral: -0.024, height: 0.008, type: 'star', onShortcut: 'desk_ruler_bridge' },
      { id: 'desk_c7', lapP: 0.84, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'desk_c8', lapP: 0.96, lateral: 0.0, height: 0.006, type: 'coin' },
    ],
    challenges: [
      { id: 'desk_podium', name: 'Desk Debut', description: 'Finish Top 3 on Study Desk', type: 'finish_rank', target: 3, rewardCoins: 45 },
      { id: 'desk_stunts', name: 'Desk Acrobat', description: 'Score at least 800 stunt points in one race', type: 'stunt_score', target: 800, rewardCoins: 55 },
      { id: 'desk_shortcut', name: 'Ruler Runner', description: 'Use the Ruler Bridge shortcut during the race', type: 'shortcut', target: 1, rewardCoins: 60 },
    ],
    starThresholds: {
      1: { rankMax: 6 },
      2: { rankMax: 4 },
      3: { rankMax: 2 },
      4: { rankMax: 1 },
      5: { rankMax: 1, minStunts: 900, minChallenges: 2 },
    },
    opponents: [
      { id: 'ai_1', name: 'Nibbler', vehicleId: 'beach_buggy', colorHex: 0x38bdf8, skill: 'easy', basePace: 0.84 },
      { id: 'ai_2', name: 'Clippy Jr.', vehicleId: 'rally_buggy', colorHex: 0x34d399, skill: 'easy', basePace: 0.88 },
      { id: 'ai_3', name: 'Marker', vehicleId: 'stunt_buggy', colorHex: 0xf472b6, skill: 'easy', basePace: 0.91 },
      { id: 'ai_4', name: 'Stapler', vehicleId: 'monster_buggy', colorHex: 0xfbbf24, skill: 'normal', basePace: 0.95 },
      { id: 'ai_5', name: 'Keycap', vehicleId: 'mini_racer', colorHex: 0xa78bfa, skill: 'normal', basePace: 0.98 },
    ],
  },

  {
    id: 'bedroom',
    order: 2,
    name: 'Bedroom Stunt',
    world: 'Bedroom',
    subtitle: 'Bed Climb & Pillow Drop',
    description:
      'Launch off the oak nightstand across plush duvet fabric, drop down the pillow chute, and carve past scattered toys.',
    difficulty: 'EASY',
    laps: 3,
    themeColor: '#38bdf8',
    unlockRequirements: { type: 'level_or_stars', prevLevel: 'desk', minStars: 1, label: 'Finish Study Desk (1+ Star)' },
    rewards: {
      baseCoins: 110,
      firstPlaceBonus: 80,
      perStarCoins: 30,
      unlocksNextLevel: 'living',
    },
    splineType: 'indoor_catmull',
    worldBounds: { width: 1.5, depth: 1.0, floor_y: 0.0 },
    trackWidth: 0.025,
    startFinishLapP: 0.0,
    controlPoints: [
      [0.48, 0.018, 0.28],
      [0.50, 0.020, 0.07],
      [0.42, 0.045, -0.05],
      [0.28, 0.105, -0.10],
      [0.10, 0.155, -0.12],
      [-0.08, 0.168, -0.10],
      [-0.24, 0.135, -0.03],
      [-0.40, 0.060, 0.02],
      [-0.48, 0.028, 0.14],
      [-0.40, 0.018, 0.25],
      [-0.20, 0.022, 0.30],
      [0.04, 0.024, 0.30],
      [0.28, 0.023, 0.30],
      [0.45, 0.021, 0.30],
    ],
    sectors: [
      { id: 1, name: 'Nightstand Launch' },
      { id: 2, name: 'Bed Climb' },
      { id: 3, name: 'Pillow Drop' },
      { id: 4, name: 'Toy Shelf Sweep' },
      { id: 5, name: 'Carpet Rug Run' },
      { id: 6, name: 'Bedroom Finish' },
    ],
    surfaceByLapP: (p) => {
      if (p > 0.14 && p < 0.28) return 'wood';
      if (p > 0.28 && p < 0.44) return 'mattress';
      if (p > 0.44 && p < 0.58) return 'fabric';
      if (p > 0.72 && p < 0.89) return 'carpet';
      return 'plastic';
    },
    jumpByLapP: (p) => {
      if (p > 0.11 && p < 0.16) return 0.95;
      if (p > 0.43 && p < 0.48) return 0.78;
      return 0;
    },
    boostPadsLapP: [0.07, 0.58, 0.88],
    checkpointsLapP: [0.17, 0.36, 0.55, 0.74, 0.90],
    shortcuts: [
      {
        id: 'bedroom_pillow_gap',
        name: 'Pillow Gap Shortcut',
        entryLapP: 0.48,
        exitLapP: 0.64,
        entrySide: -1,
        lateralOffsetDelta: -0.034,
        riskLabel: 'Tight Pillow Alley',
        colorHex: 0xf472b6,
      },
    ],
    hazards: [
      { id: 'bed_block_1', type: 'bumper', lapP: 0.61, lateral: 0.004, label: 'Wooden Toy Block', radius: 0.012 },
      { id: 'bed_marble', type: 'rolling', lapP: 0.79, lateral: -0.003, label: 'Glass Marble', radius: 0.010 },
      { id: 'bed_book', type: 'bumper', lapP: 0.24, lateral: -0.004, label: 'Hardcover Book Corner', radius: 0.012 },
    ],
    collectibleLapPs: [
      { id: 'bed_c1', lapP: 0.14, lateral: 0.0, height: 0.016, type: 'star' },
      { id: 'bed_c2', lapP: 0.29, lateral: 0.005, height: 0.006, type: 'coin' },
      { id: 'bed_c3', lapP: 0.455, lateral: 0.0, height: 0.015, type: 'star' },
      { id: 'bed_c4', lapP: 0.56, lateral: -0.034, height: 0.007, type: 'star', onShortcut: 'bedroom_pillow_gap' },
      { id: 'bed_c5', lapP: 0.65, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'bed_c6', lapP: 0.77, lateral: 0.005, height: 0.006, type: 'coin' },
      { id: 'bed_c7', lapP: 0.84, lateral: 0.0, height: 0.006, type: 'coin' },
      { id: 'bed_c8', lapP: 0.93, lateral: 0.003, height: 0.006, type: 'coin' },
      { id: 'bed_c9', lapP: 0.05, lateral: -0.004, height: 0.006, type: 'coin' },
    ],
    challenges: [
      { id: 'bed_win', name: 'Pillow Podium', description: 'Finish 2nd or better in Bedroom Stunt', type: 'finish_rank', target: 2, rewardCoins: 65 },
      { id: 'bed_stunts', name: 'Air Time King', description: 'Score 1,400+ stunt points in Bedroom Stunt', type: 'stunt_score', target: 1400, rewardCoins: 75 },
      { id: 'bed_collect', name: 'Toy Collector', description: 'Collect 6+ tokens in one Bedroom race', type: 'collect_count', target: 6, rewardCoins: 60 },
    ],
    starThresholds: {
      1: { rankMax: 5 },
      2: { rankMax: 3 },
      3: { rankMax: 2 },
      4: { rankMax: 1 },
      5: { rankMax: 1, minStunts: 1400, minChallenges: 2 },
    },
    opponents: [
      { id: 'ai_b1', name: 'Plushie', vehicleId: 'beach_buggy', colorHex: 0xfb7185, skill: 'easy', basePace: 0.86 },
      { id: 'ai_b2', name: 'Snooze', vehicleId: 'rally_buggy', colorHex: 0x34d399, skill: 'normal', basePace: 0.91 },
      { id: 'ai_b3', name: 'Brick', vehicleId: 'monster_buggy', colorHex: 0xf59e0b, skill: 'normal', basePace: 0.94 },
      { id: 'ai_b4', name: 'Flipz', vehicleId: 'stunt_buggy', colorHex: 0x22d3ee, skill: 'normal', basePace: 0.97 },
      { id: 'ai_b5', name: 'Nighthawk', vehicleId: 'mini_racer', colorHex: 0xc084fc, skill: 'normal', basePace: 1.00 },
    ],
  },

  {
    id: 'living',
    order: 3,
    name: 'Living Room GP',
    world: 'Living Room',
    subtitle: 'Sofa Launch & Walnut Table Jump',
    description:
      'Blast across herringbone oak, leap the walnut coffee table beside controllers & candles, weave cushions, and drift the woven rug.',
    difficulty: 'MEDIUM',
    laps: 3,
    themeColor: '#f59e0b',
    unlockRequirements: { type: 'level_or_stars', prevLevel: 'bedroom', minStars: 3, label: 'Complete Bedroom or 3 Stars' },
    rewards: {
      baseCoins: 140,
      firstPlaceBonus: 100,
      perStarCoins: 35,
      unlocksNextLevel: 'kitchen',
    },
    splineType: 'indoor_catmull',
    worldBounds: { width: 1.8, depth: 1.2, floor_y: 0.0 },
    trackWidth: 0.025,
    startFinishLapP: 0.0,
    controlPoints: [
      [0.62, 0.018, 0.34],
      [0.64, 0.022, 0.12],
      [0.54, 0.055, -0.02],
      [0.36, 0.105, 0.05],
      [0.16, 0.120, 0.05],
      [-0.04, 0.075, -0.06],
      [-0.26, 0.045, -0.08],
      [-0.46, 0.026, 0.02],
      [-0.56, 0.024, 0.22],
      [-0.46, 0.022, 0.37],
      [-0.18, 0.022, 0.42],
      [0.12, 0.022, 0.42],
      [0.39, 0.022, 0.40],
      [0.58, 0.021, 0.36],
    ],
    sectors: [
      { id: 1, name: 'Sofa Approach' },
      { id: 2, name: 'Coffee Table Jump' },
      { id: 3, name: 'Cushion Sweep' },
      { id: 4, name: 'TV Console Dash' },
      { id: 5, name: 'Woven Rug Drift' },
      { id: 6, name: 'Living Room Finish' },
    ],
    surfaceByLapP: (p) => {
      if (p > 0.18 && p < 0.28) return 'glass'; // Coffee table top glass coaster strip!
      if (p > 0.28 && p < 0.42) return 'fabric'; // Sofa cushion
      if (p > 0.42 && p < 0.56) return 'carpet';
      if (p > 0.68 && p < 0.85) return 'carpet';
      return 'wood';
    },
    jumpByLapP: (p) => {
      if (p > 0.175 && p < 0.235) return 0.94;
      if (p > 0.47 && p < 0.525) return 0.72;
      return 0;
    },
    boostPadsLapP: [0.08, 0.40, 0.78],
    checkpointsLapP: [0.16, 0.34, 0.54, 0.73, 0.90],
    shortcuts: [
      {
        id: 'living_table_tunnel',
        name: 'Under-Table Tunnel',
        entryLapP: 0.66,
        exitLapP: 0.82,
        entrySide: -1,
        lateralOffsetDelta: -0.036,
        riskLabel: 'Low-Clearance Tunnel',
        colorHex: 0xf59e0b,
      },
    ],
    hazards: [
      { id: 'liv_remote', type: 'bumper', lapP: 0.27, lateral: 0.004, label: 'TV Remote Bumper', radius: 0.012 },
      { id: 'liv_coaster', type: 'rolling', lapP: 0.59, lateral: -0.003, label: 'Rolling Cork Coaster', radius: 0.011 },
      { id: 'liv_gamepad', type: 'bumper', lapP: 0.83, lateral: 0.004, label: 'Dropped Gamepad', radius: 0.012 },
    ],
    collectibleLapPs: [
      { id: 'liv_c1', lapP: 0.205, lateral: 0.0, height: 0.018, type: 'star' },
      { id: 'liv_c2', lapP: 0.33, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'liv_c3', lapP: 0.495, lateral: 0.0, height: 0.015, type: 'star' },
      { id: 'liv_c4', lapP: 0.74, lateral: -0.036, height: 0.007, type: 'star', onShortcut: 'living_table_tunnel' },
      { id: 'liv_c5', lapP: 0.61, lateral: 0.005, height: 0.006, type: 'coin' },
      { id: 'liv_c6', lapP: 0.76, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'liv_c7', lapP: 0.89, lateral: -0.003, height: 0.006, type: 'coin' },
      { id: 'liv_c8', lapP: 0.95, lateral: 0.0, height: 0.006, type: 'coin' },
      { id: 'liv_c9', lapP: 0.10, lateral: 0.003, height: 0.006, type: 'coin' },
      { id: 'liv_c10', lapP: 0.43, lateral: 0.004, height: 0.006, type: 'coin' },
    ],
    challenges: [
      { id: 'liv_win', name: 'Lounge Leader', description: 'Win 1st Place in Living Room GP', type: 'finish_rank', target: 1, rewardCoins: 90 },
      { id: 'liv_clean', name: 'Clean Living', description: 'Finish 2+ laps with zero guardrail crashes', type: 'clean_laps', target: 2, rewardCoins: 80 },
      { id: 'liv_shortcut', name: 'Sofa Slider', description: 'Hit the Under-Table Tunnel shortcut', type: 'shortcut', target: 1, rewardCoins: 70 },
    ],
    starThresholds: {
      1: { rankMax: 5 },
      2: { rankMax: 3 },
      3: { rankMax: 2 },
      4: { rankMax: 1 },
      5: { rankMax: 1, minStunts: 1800, minChallenges: 2 },
    },
    opponents: [
      { id: 'ai_l1', name: 'Cushion', vehicleId: 'beach_buggy', colorHex: 0x38bdf8, skill: 'normal', basePace: 0.90 },
      { id: 'ai_l2', name: 'Ottoman', vehicleId: 'monster_buggy', colorHex: 0xf59e0b, skill: 'normal', basePace: 0.93 },
      { id: 'ai_l3', name: 'Channel 7', vehicleId: 'rally_buggy', colorHex: 0x10b981, skill: 'normal', basePace: 0.96 },
      { id: 'ai_l4', name: 'Flick', vehicleId: 'stunt_buggy', colorHex: 0xf472b6, skill: 'hard', basePace: 1.00 },
      { id: 'ai_l5', name: 'Walnut', vehicleId: 'mini_racer', colorHex: 0xeab308, skill: 'hard', basePace: 1.03 },
    ],
  },

  {
    id: 'kitchen',
    order: 4,
    name: 'Kitchen Tile Dash',
    world: 'Kitchen',
    subtitle: 'Counter Climb & Chair Slalom',
    description:
      'High-speed, low-grip porcelain tiles, cardboard cereal-box ramps, stainless steel island hairpin, and dining chair slalom hazards.',
    difficulty: 'HARD',
    laps: 3,
    themeColor: '#22d3ee',
    unlockRequirements: { type: 'level_or_stars', prevLevel: 'living', minStars: 6, label: 'Complete Living Room or 6 Stars' },
    rewards: {
      baseCoins: 175,
      firstPlaceBonus: 130,
      perStarCoins: 40,
      unlocksNextLevel: 'wholeHouse',
    },
    splineType: 'indoor_catmull',
    worldBounds: { width: 1.65, depth: 1.15, floor_y: 0.0 },
    trackWidth: 0.024,
    startFinishLapP: 0.0,
    controlPoints: [
      [0.55, 0.020, 0.35],
      [0.58, 0.028, 0.14],
      [0.53, 0.065, -0.02],
      [0.39, 0.115, -0.10],
      [0.18, 0.125, -0.10],
      [-0.04, 0.085, -0.05],
      [-0.26, 0.055, 0.10],
      [-0.45, 0.026, 0.18],
      [-0.52, 0.021, 0.34],
      [-0.36, 0.020, 0.43],
      [-0.08, 0.020, 0.44],
      [0.20, 0.020, 0.43],
      [0.42, 0.020, 0.40],
      [0.54, 0.020, 0.35],
    ],
    sectors: [
      { id: 1, name: 'Porcelain Tile Sprint' },
      { id: 2, name: 'Countertop Climb' },
      { id: 3, name: 'Steel Island Hairpin' },
      { id: 4, name: 'Dining Table Jump' },
      { id: 5, name: 'Chair Leg Slalom' },
      { id: 6, name: 'Kitchen Finish' },
    ],
    surfaceByLapP: (p) => {
      if (p > 0.18 && p < 0.25) return 'cardboard'; // Cereal box ramp
      if (p > 0.25 && p < 0.38) return 'metal'; // Stainless counter strip
      if (p > 0.38 && p < 0.56) return 'wood'; // Dining table wood
      return 'tile';
    },
    jumpByLapP: (p) => {
      if (p > 0.195 && p < 0.265) return 0.92;
      if (p > 0.46 && p < 0.52) return 0.78;
      return 0;
    },
    boostPadsLapP: [0.06, 0.35, 0.72],
    checkpointsLapP: [0.16, 0.34, 0.54, 0.73, 0.90],
    shortcuts: [
      {
        id: 'kitchen_island_cut',
        name: 'Breadboard Bridge',
        entryLapP: 0.29,
        exitLapP: 0.43,
        entrySide: 1,
        lateralOffsetDelta: 0.033,
        riskLabel: 'High Counter Gap',
        colorHex: 0x34d399,
      },
    ],
    hazards: [
      { id: 'kit_chair_1', type: 'bumper', lapP: 0.69, lateral: -0.005, label: 'Dining Chair Leg L', radius: 0.011 },
      { id: 'kit_chair_2', type: 'bumper', lapP: 0.76, lateral: 0.005, label: 'Dining Chair Leg R', radius: 0.011 },
      { id: 'kit_can', type: 'rolling', lapP: 0.85, lateral: 0.0, label: 'Rolling Soda Can', radius: 0.011 },
      { id: 'kit_spoon', type: 'bumper', lapP: 0.41, lateral: -0.004, label: 'Wooden Spoon', radius: 0.010 },
    ],
    collectibleLapPs: [
      { id: 'kit_c1', lapP: 0.23, lateral: 0.0, height: 0.018, type: 'star' },
      { id: 'kit_c2', lapP: 0.36, lateral: 0.033, height: 0.009, type: 'star', onShortcut: 'kitchen_island_cut' },
      { id: 'kit_c3', lapP: 0.49, lateral: 0.0, height: 0.016, type: 'star' },
      { id: 'kit_c4', lapP: 0.63, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'kit_c5', lapP: 0.725, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'kit_c6', lapP: 0.79, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'kit_c7', lapP: 0.88, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'kit_c8', lapP: 0.94, lateral: 0.0, height: 0.006, type: 'coin' },
      { id: 'kit_c9', lapP: 0.09, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'kit_c10', lapP: 0.56, lateral: 0.003, height: 0.006, type: 'coin' },
    ],
    challenges: [
      { id: 'kit_podium', name: 'Tile Tamer', description: 'Finish Top 2 in Kitchen Tile Dash', type: 'finish_rank', target: 2, rewardCoins: 95 },
      { id: 'kit_win', name: 'Kitchen King', description: 'Win 1st Place in Kitchen Tile Dash', type: 'finish_rank', target: 1, rewardCoins: 120 },
      { id: 'kit_stunts', name: 'Counter Flip', description: 'Score 2,000+ stunt points in Kitchen', type: 'stunt_score', target: 2000, rewardCoins: 95 },
      { id: 'kit_shortcut', name: 'Chef Shortcut', description: 'Take the Breadboard Bridge shortcut', type: 'shortcut', target: 1, rewardCoins: 85 },
    ],
    starThresholds: {
      1: { rankMax: 4 },
      2: { rankMax: 3 },
      3: { rankMax: 2 },
      4: { rankMax: 1 },
      5: { rankMax: 1, minStunts: 2000, minChallenges: 3 },
    },
    opponents: [
      { id: 'ai_k1', name: 'Whisk', vehicleId: 'rally_buggy', colorHex: 0x34d399, skill: 'normal', basePace: 0.94 },
      { id: 'ai_k2', name: 'Kettle', vehicleId: 'monster_buggy', colorHex: 0xf97316, skill: 'hard', basePace: 0.98 },
      { id: 'ai_k3', name: 'Tile Drift', vehicleId: 'mini_racer', colorHex: 0x22d3ee, skill: 'hard', basePace: 1.01 },
      { id: 'ai_k4', name: 'Spatula', vehicleId: 'stunt_buggy', colorHex: 0xf43f5e, skill: 'hard', basePace: 1.04 },
      { id: 'ai_k5', name: 'Espresso', vehicleId: 'mini_racer', colorHex: 0xfacc15, skill: 'hard', basePace: 1.07 },
    ],
  },

  {
    id: 'wholeHouse',
    order: 5,
    name: 'Whole House Tour',
    world: 'Whole House',
    subtitle: 'Grand Cross-Room Finale',
    description:
      'Flagship cross-room marathon: Bedroom -> Hallway Carpet -> Living Room Sofa -> Kitchen Counter -> Dining Table Drop -> Final Stunt.',
    difficulty: 'EXPERT',
    laps: 3,
    themeColor: '#c084fc',
    unlockRequirements: { type: 'level_or_stars', prevLevel: 'kitchen', minStars: 9, label: 'Complete Kitchen or 9 Stars' },
    rewards: {
      baseCoins: 240,
      firstPlaceBonus: 180,
      perStarCoins: 50,
      unlocksNextLevel: null,
    },
    splineType: 'indoor_catmull',
    worldBounds: { width: 2.6, depth: 1.5, floor_y: 0.0 },
    trackWidth: 0.025,
    startFinishLapP: 0.0,
    lap3Escalation: true,
    controlPoints: [
      [0.92, 0.020, 0.42],
      [0.98, 0.028, 0.18],
      [0.82, 0.055, 0.00],
      [0.62, 0.085, -0.12],
      [0.38, 0.120, -0.20],
      [0.12, 0.160, -0.18],
      [-0.16, 0.180, -0.16],
      [-0.42, 0.085, -0.10],
      [-0.68, 0.040, -0.04],
      [-0.90, 0.060, 0.08],
      [-0.96, 0.028, 0.25],
      [-0.80, 0.020, 0.44],
      [-0.50, 0.020, 0.48],
      [-0.18, 0.022, 0.48],
      [0.16, 0.022, 0.48],
      [0.46, 0.022, 0.46],
      [0.72, 0.021, 0.45],
    ],
    sectors: [
      { id: 1, name: 'Bedroom Launch' },
      { id: 2, name: 'Hallway Runner' },
      { id: 3, name: 'Sofa-to-Table Jump' },
      { id: 4, name: 'Kitchen Counter Climb' },
      { id: 5, name: 'Dining Drop Sprint' },
      { id: 6, name: 'Whole House Finish' },
    ],
    surfaceByLapP: (p) => {
      if (p < 0.15) return 'wood';
      if (p < 0.30) return 'carpet';
      if (p < 0.48) return 'fabric';
      if (p < 0.62) return 'cardboard';
      if (p < 0.78) return 'tile';
      if (p < 0.90) return 'metal';
      return 'plastic';
    },
    jumpByLapP: (p) => {
      if (p > 0.14 && p < 0.20) return 1.0;
      if (p > 0.40 && p < 0.47) return 0.92;
      if (p > 0.67 && p < 0.73) return 0.88;
      return 0;
    },
    boostPadsLapP: [0.06, 0.32, 0.60, 0.86],
    checkpointsLapP: [0.15, 0.31, 0.48, 0.65, 0.82, 0.93],
    shortcuts: [
      {
        id: 'house_hall_gap',
        name: 'Hallway Runner Cut',
        entryLapP: 0.22,
        exitLapP: 0.36,
        entrySide: -1,
        lateralOffsetDelta: -0.036,
        riskLabel: 'Tight Hallway Threshold',
        colorHex: 0x38bdf8,
      },
      {
        id: 'house_dining_drop',
        name: 'Dining Table Flyover',
        entryLapP: 0.64,
        exitLapP: 0.79,
        entrySide: 1,
        lateralOffsetDelta: 0.036,
        riskLabel: 'Blind Kitchen Drop',
        colorHex: 0xc084fc,
      },
    ],
    hazards: [
      { id: 'wh_block', type: 'bumper', lapP: 0.26, lateral: 0.004, label: 'Hallway Doorstop', radius: 0.012 },
      { id: 'wh_remote', type: 'bumper', lapP: 0.51, lateral: -0.004, label: 'Sofa Cushion Edge', radius: 0.012 },
      { id: 'wh_can', type: 'rolling', lapP: 0.76, lateral: 0.0, label: 'Kitchen Soda Can', radius: 0.011 },
      { id: 'wh_chair', type: 'bumper', lapP: 0.85, lateral: -0.004, label: 'Dining Chair Leg', radius: 0.012 },
      { id: 'wh_lap3_toy', type: 'rolling', lapP: 0.91, lateral: 0.003, label: 'Lap 3 Chaos Marble', radius: 0.012, lap3Only: true },
    ],
    collectibleLapPs: [
      { id: 'wh_c1', lapP: 0.17, lateral: 0.0, height: 0.018, type: 'star' },
      { id: 'wh_c2', lapP: 0.29, lateral: -0.036, height: 0.008, type: 'star', onShortcut: 'house_hall_gap' },
      { id: 'wh_c3', lapP: 0.435, lateral: 0.0, height: 0.017, type: 'star' },
      { id: 'wh_c4', lapP: 0.55, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'wh_c5', lapP: 0.70, lateral: 0.0, height: 0.017, type: 'star' },
      { id: 'wh_c6', lapP: 0.72, lateral: 0.036, height: 0.010, type: 'star', onShortcut: 'house_dining_drop' },
      { id: 'wh_c7', lapP: 0.81, lateral: -0.004, height: 0.006, type: 'coin' },
      { id: 'wh_c8', lapP: 0.88, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'wh_c9', lapP: 0.94, lateral: 0.0, height: 0.006, type: 'coin' },
      { id: 'wh_c10', lapP: 0.08, lateral: -0.003, height: 0.006, type: 'coin' },
      { id: 'wh_c11', lapP: 0.37, lateral: 0.004, height: 0.006, type: 'coin' },
      { id: 'wh_c12', lapP: 0.62, lateral: -0.003, height: 0.006, type: 'coin' },
    ],
    challenges: [
      { id: 'wh_podium', name: 'Grand Tour Finisher', description: 'Finish Top 3 in Whole House Tour', type: 'finish_rank', target: 3, rewardCoins: 120 },
      { id: 'wh_win', name: 'Master of the House', description: 'Win 1st Place in Whole House Tour', type: 'finish_rank', target: 1, rewardCoins: 180 },
      { id: 'wh_stunts', name: 'Cross-Room Daredevil', description: 'Score 2,500+ stunt points in Whole House', type: 'stunt_score', target: 2500, rewardCoins: 140 },
      { id: 'wh_shortcuts', name: 'Two-Cut Legend', description: 'Use 2 shortcuts in Whole House Tour', type: 'shortcut', target: 2, rewardCoins: 130 },
    ],
    starThresholds: {
      1: { rankMax: 4 },
      2: { rankMax: 3 },
      3: { rankMax: 2 },
      4: { rankMax: 1 },
      5: { rankMax: 1, minStunts: 2500, minChallenges: 3 },
    },
    opponents: [
      { id: 'ai_w1', name: 'Rover', vehicleId: 'rally_buggy', colorHex: 0x34d399, skill: 'hard', basePace: 0.98 },
      { id: 'ai_w2', name: 'Vortex', vehicleId: 'stunt_buggy', colorHex: 0x38bdf8, skill: 'hard', basePace: 1.02 },
      { id: 'ai_w3', name: 'Goliath', vehicleId: 'monster_buggy', colorHex: 0xf97316, skill: 'expert', basePace: 1.05 },
      { id: 'ai_w4', name: 'Apex', vehicleId: 'mini_racer', colorHex: 0xf43f5e, skill: 'expert', basePace: 1.08 },
      { id: 'ai_w5', name: 'House Boss', vehicleId: 'mini_racer', colorHex: 0xfacc15, skill: 'expert', basePace: 1.11 },
    ],
  },
];

export const LEVEL_MAP = Object.fromEntries(
  LEVEL_DEFINITIONS.map((lvl) => [lvl.id, lvl])
);
