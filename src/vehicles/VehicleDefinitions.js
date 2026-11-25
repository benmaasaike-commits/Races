/**
 * VehicleDefinitions
 * 5 playable miniature beach-buggy / household racer archetypes with distinct
 * stats, handling personality, silhouettes, and progression unlock rules.
 */

export const VEHICLE_DEFINITIONS = [
  {
    id: 'beach_buggy',
    order: 1,
    name: 'Tide Runner',
    tagline: 'Balanced Household Beach Buggy',
    description:
      'Original tubular-frame toy buggy. Predictable cornering, crisp suspension hops, and clean drift boosts.',
    unlockRule: { type: 'starter', label: 'Starter Vehicle' },
    costCoins: 0,
    stats: {
      speed: 7,
      acceleration: 7,
      grip: 7,
      drift: 7,
      jump: 7,
      boost: 7,
    },
    physics: {
      topSpeedMult: 1.0,
      accelMult: 1.0,
      gripMult: 1.0,
      driftSlipMult: 1.0,
      jumpMult: 1.0,
      boostPowerMult: 1.0,
      boostChargeMult: 1.0,
      airControlMult: 1.0,
      impactResist: 1.0,
      surfaceOffroadBonus: 0.0,
    },
    geometry: {
      chassisScale: [1.0, 1.0, 1.0],
      wheelRadiusMult: 1.0,
      wheelWidthMult: 1.0,
      rideHeightBias: 0.0,
      style: 'buggy',
    },
  },
  {
    id: 'rally_buggy',
    order: 2,
    name: 'Apex Trail',
    tagline: 'High-Grip Off-Road Rally Buggy',
    description:
      'Tuned suspension arms and biting tread cut through plush carpets and bedding without losing corner exit punch.',
    unlockRule: { type: 'coins_or_stars', coins: 220, stars: 4, label: 'Earn 4 Stars or 220 Coins' },
    costCoins: 220,
    stats: {
      speed: 7,
      acceleration: 9,
      grip: 9,
      drift: 8,
      jump: 6,
      boost: 7,
    },
    physics: {
      topSpeedMult: 1.01,
      accelMult: 1.12,
      gripMult: 1.16,
      driftSlipMult: 0.88,
      jumpMult: 0.96,
      boostPowerMult: 1.02,
      boostChargeMult: 1.08,
      airControlMult: 1.05,
      impactResist: 1.1,
      surfaceOffroadBonus: 0.09,
    },
    geometry: {
      chassisScale: [1.04, 1.02, 1.02],
      wheelRadiusMult: 1.08,
      wheelWidthMult: 1.12,
      rideHeightBias: 0.0004,
      style: 'rally',
    },
  },
  {
    id: 'stunt_buggy',
    order: 3,
    name: 'Aero Hopper',
    tagline: 'Airborne Stunt & Flip Specialist',
    description:
      'Featherweight carbon tub built for big sofa launches, rapid mid-air flips, and explosive stunt combo multipliers.',
    unlockRule: { type: 'coins_or_stars', coins: 340, stars: 8, label: 'Earn 8 Stars or 340 Coins' },
    costCoins: 340,
    stats: {
      speed: 8,
      acceleration: 8,
      grip: 6,
      drift: 8,
      jump: 10,
      boost: 8,
    },
    physics: {
      topSpeedMult: 1.03,
      accelMult: 1.06,
      gripMult: 0.94,
      driftSlipMult: 1.12,
      jumpMult: 1.24,
      boostPowerMult: 1.06,
      boostChargeMult: 1.14,
      airControlMult: 1.38,
      impactResist: 0.95,
      surfaceOffroadBonus: 0.03,
    },
    geometry: {
      chassisScale: [0.96, 0.94, 1.02],
      wheelRadiusMult: 0.98,
      wheelWidthMult: 0.96,
      rideHeightBias: 0.0002,
      style: 'stunt',
    },
  },
  {
    id: 'monster_buggy',
    order: 4,
    name: 'Titan Tread',
    tagline: 'Heavyweight Household Crusher',
    description:
      'Oversized knobby tires plow cleanly over stationery clutter, shrugs off AI shunts, and unleashes massive boost torque.',
    unlockRule: { type: 'coins_or_stars', coins: 460, stars: 12, label: 'Earn 12 Stars or 460 Coins' },
    costCoins: 460,
    stats: {
      speed: 7,
      acceleration: 6,
      grip: 8,
      drift: 6,
      jump: 8,
      boost: 10,
    },
    physics: {
      topSpeedMult: 0.98,
      accelMult: 0.94,
      gripMult: 1.08,
      driftSlipMult: 0.92,
      jumpMult: 1.08,
      boostPowerMult: 1.18,
      boostChargeMult: 0.95,
      airControlMult: 0.88,
      impactResist: 1.45,
      surfaceOffroadBonus: 0.14,
    },
    geometry: {
      chassisScale: [1.14, 1.16, 1.04],
      wheelRadiusMult: 1.32,
      wheelWidthMult: 1.38,
      rideHeightBias: 0.0012,
      style: 'monster',
    },
  },
  {
    id: 'mini_racer',
    order: 5,
    name: 'Micro Bolt',
    tagline: 'Ultra-Low Top-Speed Circuit Prototype',
    description:
      'Razor-low track car engineered for hard tile, desk glass, and Whole House sprints. Blistering straight-line velocity.',
    unlockRule: { type: 'coins_or_stars', coins: 600, stars: 16, label: 'Earn 16 Stars or 600 Coins' },
    costCoins: 600,
    stats: {
      speed: 10,
      acceleration: 8,
      grip: 7,
      drift: 10,
      jump: 5,
      boost: 9,
    },
    physics: {
      topSpeedMult: 1.1,
      accelMult: 1.05,
      gripMult: 0.96,
      driftSlipMult: 1.18,
      jumpMult: 0.88,
      boostPowerMult: 1.12,
      boostChargeMult: 1.24,
      airControlMult: 1.0,
      impactResist: 0.85,
      surfaceOffroadBonus: -0.04,
    },
    geometry: {
      chassisScale: [0.95, 0.82, 1.08],
      wheelRadiusMult: 0.88,
      wheelWidthMult: 1.12,
      rideHeightBias: -0.0003,
      style: 'racer',
    },
  },
];

export const VEHICLE_MAP = Object.fromEntries(
  VEHICLE_DEFINITIONS.map((v) => [v.id, v])
);

export function getVehicleDefinition(vehicleId) {
  return VEHICLE_MAP[vehicleId] || VEHICLE_DEFINITIONS[0];
}
