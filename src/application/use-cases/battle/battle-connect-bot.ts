import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattleSubscriptions from "../../ports/battle-subscriptions.port";
import {BotRequests} from "../../ports/gateways.port";

/**
 * Игрок, подписанный на баттл, просит бота-соперника.
 */
export class BattleConnectBotUseCase {
    constructor(
        private readonly botRequests: BotRequests,
        private readonly battleSubscriptions: BattleSubscriptions,
    ) {
    }

    async execute(
        profileId: ProfileId,
        battleId: BattleId,
    ): Promise<void> {
        const websockets = this.battleSubscriptions.getBattleSockets(battleId);

        if (!websockets) {
            return;
        }

        for (const websocket of websockets) {
            const context = this.battleSubscriptions.getSocketContext(websocket);

            if (context && profileId.equals(context.profileId)) {
                await this.botRequests.requestBot(battleId);
            }
        }
    }
}

export default BattleConnectBotUseCase;
