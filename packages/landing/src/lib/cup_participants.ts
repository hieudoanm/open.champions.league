import type { Club } from './types';
import participants128 from '@/data/participants128.json';
import type { Participant } from './participants';

/** The 128 cup participants (access-list 32 + best remaining European clubs). */
export const CUP_PARTICIPANTS: Participant[] = participants128 as Participant[];

/**
 * Map to engine clubs in seed order — best Opta rating first. The cup
 * bracket seeds purely by this ordering.
 */
export function cupParticipantsToClubs(
  list: Participant[] = CUP_PARTICIPANTS
): Club[] {
  return [...list]
    .sort((a, b) => b.rating - a.rating)
    .map((p) => ({
      id: p.id,
      name: p.name,
      country: p.association,
      coefficient: p.rating,
      attack: p.rating,
      defence: p.rating
    }));
}
