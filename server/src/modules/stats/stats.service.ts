import { Bot } from '../bots/bot.model.js';
import { DocumentModel } from '../documents/document.model.js';
import { ChatSession } from '../chat/session.model.js';
import { Message } from '../chat/message.model.js';

export interface DashboardStats {
  botCount: number;
  documentCount: number;
  sessionCount: number;
  messageCount: number;
}

export class StatsService {
  /**
   * Counts for the dashboard's stat tiles, scoped to one account.
   *
   * Everything fans out from the user's bots, because that is the only
   * collection with a direct userId. Documents, sessions, and messages are all
   * reached through those bot IDs — never queried globally.
   */
  async getForUser(userId: string): Promise<DashboardStats> {
    const bots = await Bot.find({ userId }).select('_id');
    const botIds = bots.map((b) => b._id);

    // No bots means no children; skip four pointless queries.
    if (botIds.length === 0) {
      return {
        botCount: 0,
        documentCount: 0,
        sessionCount: 0,
        messageCount: 0,
      };
    }

    const sessions = await ChatSession.find({ botId: { $in: botIds } }).select('_id');
    const sessionIds = sessions.map((s) => s._id);

    const [documentCount, messageCount] = await Promise.all([
      DocumentModel.countDocuments({ botId: { $in: botIds } }),
      sessionIds.length > 0
        ? Message.countDocuments({ sessionId: { $in: sessionIds } })
        : Promise.resolve(0),
    ]);

    return {
      botCount: botIds.length,
      documentCount,
      sessionCount: sessionIds.length,
      messageCount,
    };
  }
}
