import { renderGroup, uniform } from 'three/tsl';
import { WEATHER } from '../config.ts';

/** The wind (a unit direction on the ground): the way smoke drifts, the buildings' flags fly (markers.ts) and the clouds go (atmosphere.ts), across the opening view of the town. The rules' wind too (config WEATHER). */
export const WIND_X = WEATHER.windX;
export const WIND_Z = WEATHER.windZ;

/** 0 a breeze, 1 a gale (sim/weather.ts), eased: grass and reeds bow, smoke lies flat, the sails race. Set once a frame by WorldView. */
export const gale = uniform(0).setGroup(renderGroup);
/** 0 dry, 1 soaked: what is out of doors goes dark and slick. It dries slower than the rain goes over. */
export const wetness = uniform(0).setGroup(renderGroup);
