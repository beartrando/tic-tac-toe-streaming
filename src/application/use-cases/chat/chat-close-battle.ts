import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import ChatWebsocketsRegistry from "../../../infrastructure/websocket/registers/chat-websockets.registry";

/**
 * Бой завершён: чат боя закрывается — подписки и кулдауны по бою удаляются.
 */
export class ChatCloseBattleUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatWebsocketsRegistry,
        private readonly chatCooldown: ChatCooldown,
    ) {
    }

    execute(battleId: BattleId): void {
        this.chatWebsocketsRegistry.closeBattle(battleId);
        this.chatCooldown.forgetBattle(battleId);
    }
}

export default ChatCloseBattleUseCase;
