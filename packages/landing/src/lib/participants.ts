import type { Club } from './types';
import participants from '@/data/participants.json';

export interface Participant {
  id: string;
  name: string;
  association: string;
  associationRank: number;
  league: string;
  clubRank: number;
  rating: number;
}

const LIST = participants as Participant[];

/** The 32 Opta-selected participants (see packages/data/get_participants.py). */
export const OPTA_PARTICIPANTS: Participant[] = LIST;

/**
 * Map participants to engine clubs. The Opta rating (~60–99) is used for
 * attack/defence directly and as the coefficient ordering proxy for the
 * round-1 draw — it is a strength ordering, not a real UEFA coefficient.
 */
export function participantsToClubs(list: Participant[] = LIST): Club[] {
  return list.map((p) => ({
    id: p.id,
    name: p.name,
    country: p.association,
    coefficient: p.rating,
    attack: p.rating,
    defence: p.rating
  }));
}
