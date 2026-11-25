import { getVehicleDefinition } from '../vehicles/VehicleDefinitions.js';
import { getCustomizationPart, getDefaultLoadout } from '../vehicles/VehicleCustomization.js';

/**
 * Computes effective vehicle physics multipliers and visual style config
 * from the active vehicle archetype + equipped garage parts.
 */
export function buildVehicleProfile(vehicleId = 'beach_buggy', loadout = null) {
  const def = getVehicleDefinition(vehicleId);
  const safeLoadout = { ...getDefaultLoadout(), ...(loadout || {}) };

  const paint = getCustomizationPart('paint', safeLoadout.paint);
  const wheels = getCustomizationPart('wheels', safeLoadout.wheels);
  const bumper = getCustomizationPart('bumper', safeLoadout.bumper);
  const cage = getCustomizationPart('cage', safeLoadout.cage);
  const lights = getCustomizationPart('lights', safeLoadout.lights);
  const decal = getCustomizationPart('decal', safeLoadout.decal);

  const parts = [paint, wheels, bumper, cage, lights, decal].filter(Boolean);

  const physics = {
    topSpeedMult: def.physics.topSpeedMult,
    accelMult: def.physics.accelMult,
    gripMult: def.physics.gripMult,
    driftSlipMult: def.physics.driftSlipMult,
    jumpMult: def.physics.jumpMult,
    boostPowerMult: def.physics.boostPowerMult,
    boostChargeMult: def.physics.boostChargeMult,
    airControlMult: def.physics.airControlMult,
    impactResist: def.physics.impactResist,
    surfaceOffroadBonus: def.physics.surfaceOffroadBonus,
  };

  for (const part of parts) {
    if (!part.mods) continue;
    for (const [k, delta] of Object.entries(part.mods)) {
      if (typeof physics[k] === 'number' && typeof delta === 'number') {
        physics[k] += delta;
      }
    }
  }

  // Clamp sensible safety ranges
  physics.topSpeedMult = Math.max(0.85, Math.min(1.22, physics.topSpeedMult));
  physics.accelMult = Math.max(0.82, Math.min(1.28, physics.accelMult));
  physics.gripMult = Math.max(0.82, Math.min(1.3, physics.gripMult));
  physics.jumpMult = Math.max(0.8, Math.min(1.38, physics.jumpMult));
  physics.boostPowerMult = Math.max(0.88, Math.min(1.3, physics.boostPowerMult));

  // Normalized 1..10 stat bars reflecting parts + base archetype
  const uiStats = {
    speed: Math.min(10, Math.max(1, Math.round(def.stats.speed + (physics.topSpeedMult - def.physics.topSpeedMult) * 35))),
    acceleration: Math.min(10, Math.max(1, Math.round(def.stats.acceleration + (physics.accelMult - def.physics.accelMult) * 28))),
    grip: Math.min(10, Math.max(1, Math.round(def.stats.grip + (physics.gripMult - def.physics.gripMult) * 26))),
    drift: Math.min(10, Math.max(1, Math.round(def.stats.drift + (physics.driftSlipMult - def.physics.driftSlipMult) * 22))),
    jump: Math.min(10, Math.max(1, Math.round(def.stats.jump + (physics.jumpMult - def.physics.jumpMult) * 25))),
    boost: Math.min(10, Math.max(1, Math.round(def.stats.boost + (physics.boostPowerMult - def.physics.boostPowerMult) * 24))),
  };

  return {
    id: def.id,
    name: def.name,
    definition: def,
    loadout: safeLoadout,
    parts: { paint, wheels, bumper, cage, lights, decal },
    physics,
    uiStats,
    visual: {
      chassisScale: def.geometry.chassisScale,
      style: def.geometry.style,
      rideHeightBias: def.geometry.rideHeightBias,
      wheelRadiusMult: def.geometry.wheelRadiusMult * (wheels?.radiusScale || 1.0),
      wheelWidthMult: def.geometry.wheelWidthMult * (wheels?.widthScale || 1.0),
      primaryHex: paint?.primaryHex ?? 0xff6a1a,
      secondaryHex: paint?.secondaryHex ?? 0x1e2530,
      metallic: paint?.metallic ?? 0.25,
      roughness: paint?.roughness ?? 0.3,
      rimHex: wheels?.rimHex ?? 0xd0d7e2,
      tireHex: wheels?.tireHex ?? 0x1c1e22,
      bumperStyle: bumper?.style ?? 'tubular',
      bumperHex: bumper?.colorHex ?? 0x9aa4b2,
      cageStyle: cage?.style ?? 'hoop',
      cageHex: cage?.colorHex ?? 0x252b34,
      lightBeamHex: lights?.beamHex ?? 0xffebc2,
      lightBarStyle: lights?.barStyle ?? 'single',
      decalPattern: decal?.pattern ?? 'number',
      decalHex: decal?.accentHex ?? 0xffffff,
    },
  };
}
