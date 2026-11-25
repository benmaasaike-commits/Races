/**
 * VehicleCustomization
 * Functional Garage customization options affecting 3D meshes and subtle handling tuning.
 */

export const CUSTOMIZATION_SLOTS = [
  { id: 'paint', label: 'Paint' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'bumper', label: 'Bumpers' },
  { id: 'cage', label: 'Roll Cage' },
  { id: 'lights', label: 'Lights' },
  { id: 'decal', label: 'Decals' },
];

export const VEHICLE_CUSTOMIZATION_CATALOG = {
  paint: [
    {
      id: 'sunburst_orange',
      name: 'Sunburst Orange',
      primaryHex: 0xff6a1a,
      secondaryHex: 0x1e2530,
      metallic: 0.25,
      roughness: 0.3,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'ocean_cyan',
      name: 'Hydro Cyan',
      primaryHex: 0x06b6d4,
      secondaryHex: 0x162231,
      metallic: 0.3,
      roughness: 0.28,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'racing_red',
      name: 'Crimson Corsa',
      primaryHex: 0xe6292d,
      secondaryHex: 0x1a1c22,
      metallic: 0.28,
      roughness: 0.26,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'volt_lime',
      name: 'Volt Acid',
      primaryHex: 0x84cc16,
      secondaryHex: 0x1b2318,
      metallic: 0.22,
      roughness: 0.32,
      costCoins: 80,
      mods: {},
    },
    {
      id: 'cobalt_cobalt',
      name: 'Midnight Cobalt',
      primaryHex: 0x2563eb,
      secondaryHex: 0xf1f5f9,
      metallic: 0.45,
      roughness: 0.22,
      costCoins: 110,
      mods: {},
    },
    {
      id: 'champagne_gold',
      name: 'Championship Gold',
      primaryHex: 0xf5b727,
      secondaryHex: 0x191a20,
      metallic: 0.72,
      roughness: 0.18,
      costCoins: 180,
      mods: {},
    },
  ],
  wheels: [
    {
      id: 'all_terrain',
      name: 'All-Terrain Buggy',
      radiusScale: 1.0,
      widthScale: 1.0,
      rimHex: 0xd0d7e2,
      tireHex: 0x1c1e22,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'track_slicks',
      name: 'Circuit Slicks',
      radiusScale: 0.94,
      widthScale: 1.15,
      rimHex: 0xf4c430,
      tireHex: 0x14161a,
      costCoins: 100,
      mods: { topSpeedMult: 0.03, driftSlipMult: 0.05, surfaceOffroadBonus: -0.03 },
    },
    {
      id: 'knobby_dune',
      name: 'Knobby Dune Tread',
      radiusScale: 1.14,
      widthScale: 1.22,
      rimHex: 0xff7b29,
      tireHex: 0x22201e,
      costCoins: 130,
      mods: { gripMult: 0.06, surfaceOffroadBonus: 0.06, jumpMult: 0.04 },
    },
    {
      id: 'neon_aero_disc',
      name: 'Neon Aero Discs',
      radiusScale: 0.98,
      widthScale: 1.06,
      rimHex: 0x22d3ee,
      tireHex: 0x161922,
      costCoins: 180,
      mods: { topSpeedMult: 0.02, boostChargeMult: 0.08 },
    },
  ],
  bumper: [
    {
      id: 'standard_bar',
      name: 'Tubular Guard',
      style: 'tubular',
      colorHex: 0x9aa4b2,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'aero_splitter',
      name: 'Carbon Splitter',
      style: 'splitter',
      colorHex: 0x1f242d,
      costCoins: 90,
      mods: { topSpeedMult: 0.02, gripMult: 0.03 },
    },
    {
      id: 'heavy_bash',
      name: 'Heavy Bash Ram',
      style: 'bash',
      colorHex: 0xf59e0b,
      costCoins: 140,
      mods: { impactResist: 0.25, accelMult: -0.02 },
    },
  ],
  cage: [
    {
      id: 'sport_hoop',
      name: 'Sport Roll Hoop',
      style: 'hoop',
      colorHex: 0x252b34,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'dakar_full',
      name: 'Full Desert Cage',
      style: 'full',
      colorHex: 0xe2e8f0,
      costCoins: 120,
      mods: { impactResist: 0.15, airControlMult: 0.06 },
    },
    {
      id: 'stunt_wing',
      name: 'Downforce Stunt Wing',
      style: 'wing',
      colorHex: 0x06b6d4,
      costCoins: 170,
      mods: { gripMult: 0.05, airControlMult: 0.12, boostChargeMult: 0.05 },
    },
  ],
  lights: [
    {
      id: 'warm_xenon',
      name: 'Warm Halogen',
      beamHex: 0xffebc2,
      barStyle: 'single',
      costCoins: 0,
      mods: {},
    },
    {
      id: 'cyan_led',
      name: 'Cyan LED Roof Bar',
      beamHex: 0x7ef2ff,
      barStyle: 'roof_led',
      costCoins: 95,
      mods: { boostChargeMult: 0.04 },
    },
    {
      id: 'amber_rally',
      name: 'Dual Amber Rally Pods',
      beamHex: 0xffba42,
      barStyle: 'rally_pods',
      costCoins: 130,
      mods: { gripMult: 0.02 },
    },
  ],
  decal: [
    {
      id: 'num_87',
      name: '#87 Scale Edition',
      pattern: 'number',
      accentHex: 0xffffff,
      costCoins: 0,
      mods: {},
    },
    {
      id: 'twin_stripes',
      name: 'Twin Viper Stripes',
      pattern: 'stripes',
      accentHex: 0xfacc15,
      costCoins: 70,
      mods: {},
    },
    {
      id: 'lightning_bolt',
      name: 'Volt Bolt Graphic',
      pattern: 'bolt',
      accentHex: 0x38bdf8,
      costCoins: 110,
      mods: {},
    },
    {
      id: 'checkered_apex',
      name: 'Checkered Apex',
      pattern: 'checker',
      accentHex: 0xf8fafc,
      costCoins: 150,
      mods: {},
    },
  ],
};

export function getCustomizationPart(slot, partId) {
  const list = VEHICLE_CUSTOMIZATION_CATALOG[slot] || [];
  return list.find((p) => p.id === partId) || list[0] || null;
}

export function getDefaultLoadout() {
  return {
    paint: 'sunburst_orange',
    wheels: 'all_terrain',
    bumper: 'standard_bar',
    cage: 'sport_hoop',
    lights: 'warm_xenon',
    decal: 'num_87',
  };
}
