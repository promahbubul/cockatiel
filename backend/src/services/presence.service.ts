import { Types } from 'mongoose';
import { Chat } from '../models/Chat.js';
import { User } from '../models/User.js';

/** Ids of everyone the user shares at least one chat with. */
export async function getChatPartnerIds(userId: string): Promise<Set<string>> {
  const ids = await Chat.distinct('participants', { participants: new Types.ObjectId(userId) });
  const set = new Set(ids.map((id: any) => id.toString()));
  set.delete(userId);
  return set;
}

type Privacy = 'everyone' | 'contacts' | 'nobody';

export function canSeePresence(privacy: Privacy | undefined, ownerId: string, viewerId: string, partnerIds: Set<string>): boolean {
  if (ownerId === viewerId) return true;
  if (privacy === 'nobody') return false;
  if (privacy === 'contacts') return partnerIds.has(ownerId);
  return true;
}

/**
 * Hides isOnline/lastSeen on user objects whose owners restricted their "last seen" privacy.
 * Each item must have `id` (string). Loads the owners' privacy settings in one query.
 */
export async function applyPresencePrivacy<T extends { id: string; isOnline?: boolean; lastSeen?: any }>(
  users: T[],
  viewerId: string
): Promise<T[]> {
  if (users.length === 0) return users;
  const owners = await User.find({ _id: { $in: users.map((u) => u.id) } })
    .select('settings.lastSeenPrivacy')
    .lean();
  const privacyById = new Map(owners.map((o: any) => [o._id.toString(), o.settings?.lastSeenPrivacy as Privacy]));
  const needsPartners = owners.some((o: any) => o.settings?.lastSeenPrivacy === 'contacts');
  const partnerIds = needsPartners ? await getChatPartnerIds(viewerId) : new Set<string>();

  return users.map((u) =>
    canSeePresence(privacyById.get(u.id), u.id, viewerId, partnerIds)
      ? u
      : { ...u, isOnline: false, lastSeen: null }
  );
}
