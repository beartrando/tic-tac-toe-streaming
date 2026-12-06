import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import ChatSubscriptions from "../../ports/chat-subscriptions.port";

/**
 * Бой завершён: чат боя закрывается — подписки и кулдауны по бою удаляются.
 */
export class ChatCloseBattleUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatSubscriptions,
        private readonly chatCooldown: ChatCooldown,
    ) {
    }

    execute(battleId: BattleId): void {
        this.chatWebsocketsRegistry.closeBattle(battleId);
        this.chatCooldown.forgetBattle(battleId);
    }
}

export default ChatCloseBattleUseCase;
