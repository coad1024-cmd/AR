import { buildLighterAssembly } from '../lighterModel.js';
import { LIGHTER_OVERVIEW, LIGHTER_PARTS } from '../lighterSpecs.js';

export const BIC_LIGHTER_DEVICE = {
  id: 'bic-j26',
  shortLabel: 'BIC J26 Lighter',
  title: 'BIC CLASSIC MAXI',
  badge: 'J26',
  telemetry: [
    { label: 'DIM', value: LIGHTER_OVERVIEW.dimensions },
    { label: 'MASS', value: LIGHTER_OVERVIEW.weight },
    { label: 'FUEL', value: LIGHTER_OVERVIEW.fuel },
    { label: 'STD', value: LIGHTER_OVERVIEW.compliance },
  ],
  defaultSummary: {
    title: LIGHTER_OVERVIEW.model,
    material: 'Delrin® POM / Steel / Brass',
    dimensions: LIGHTER_OVERVIEW.dimensions,
    desc: 'Use two hands to spread the lighter apart, pinch to extract individual components, or drag parts with your mouse.',
    safety: `${LIGHTER_OVERVIEW.lifespan} · ${LIGHTER_OVERVIEW.compliance}`,
  },
  cameraPos: [0.25, 0.7, 16.5],
  rootRotation: [0, 0, 0],
  parts: LIGHTER_PARTS,
  buildAssembly: buildLighterAssembly,
};
