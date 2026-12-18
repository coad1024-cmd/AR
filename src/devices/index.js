import { BIC_LIGHTER_DEVICE } from './bicLighter.js';
import { VANTRO_COFFEE_DEVICE } from './vantroCoffee.js';
import { VANTRO_SUBSYSTEMS } from './vantroSubsystems.js';

export const DEVICES = {
  [BIC_LIGHTER_DEVICE.id]: BIC_LIGHTER_DEVICE,
  [VANTRO_COFFEE_DEVICE.id]: VANTRO_COFFEE_DEVICE,
  ...VANTRO_SUBSYSTEMS,
};

export const DEVICE_LIST = [VANTRO_COFFEE_DEVICE, BIC_LIGHTER_DEVICE];
export const SUBSYSTEM_LIST = Object.values(VANTRO_SUBSYSTEMS);
