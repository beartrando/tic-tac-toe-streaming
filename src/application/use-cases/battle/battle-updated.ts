import ChatCloseBattleUseCase from "../chat/chat-close-battle";
import BattleSnapshot from "../../ports/battle-snapshot";
import BattleSubscriptions from "../../ports/battle-subscriptions.port";
import {BattleNotifier} from "../../ports/notifiers.port";

export class BattleUpdatedUseCase {
    constructor(
        private readonly battleNotifier: BattleNotifier,
        private readonly battleSubscriptions: BattleSubscriptions,
        private readonly chatCloseBattleUseCase: ChatCloseBattleUseCase,
    ) {
    }

    async execute(
        battle: BattleSnapshot,
    ): Promise<void> {
        this.battleNotifier.send(battle.payload);

        if (battle.entity.isTerminated()) {
            this.battleSubscriptions.unsubscribeBattle(battle.entity.id);
            this.chatCloseBattleUseCase.execute(battle.entity.id);
        }
    }
}

export default BattleUpdatedUseCase;
