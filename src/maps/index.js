// Registro das mandalas. Para criar uma nova, veja a seção no README.
import quintas from './quintas.js';
import secundarios from './secundarios.js';
import campo from './campo.js';
import jazz from './jazz.js';
import neoRiemann from './neoRiemann.js';
import { createPortais } from './portais.js';

export const MAPS = [quintas, secundarios, campo, jazz, neoRiemann, createPortais()];

export const findMap = (id) => MAPS.find((m) => m.id === id) ?? MAPS[0];
