import {WebSocket} from 'ws';
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattleSubscriptions from "../../ports/battle-subscriptions.port";
import {BattleNotifier} from "../../ports/notifiers.port";
import {MatchmakingGateway} from "../../ports/gateways.port";

export class BattleInitUseCase {
    constructor(
        private readonly battleNotifier: BattleNotifier,
        private readonly battleSubscriptions: BattleSubscriptions,
        private readonly matchmaking: MatchmakingGateway,
    ) {
    }

    async execute(
        ws: WebSocket,
        accessToken: SessionAccessToken,
        profileId: ProfileId,
        battleId?: BattleId,
    ): Promise<void> {
        const battle = await this.matchmaking.init(profileId, battleId, accessToken);

        if (!battle) {
            return;
        }

        this.battleSubscriptions.subscribeBattle(ws, battle.entity.id);

        this.battleNotifier.send(battle.payload);
    }
}

export default BattleInitUseCase;
