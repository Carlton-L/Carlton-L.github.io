// The recorded run, bound to its two fixtures. The answers themselves are in recording-core.js.
import build from '../../../../../data/demos/futurescaper-agents-build.json';
import balance from '../../../../../data/demos/futurescaper-agents-balance.json';
import { makeRecording } from './recording-core.js';

export const { scenario, finished, firstOrder, childrenOf, balanceFor, actionsFor } = makeRecording(build, balance);
