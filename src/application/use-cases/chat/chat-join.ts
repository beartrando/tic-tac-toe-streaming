import {WebSocket} from "ws";
import ChatSubscriptions from "../../ports/chat-subscriptions.port";
import parseChatBattleId from "./parse-battle-id";

/**
 * Подписка сокета на чат боя. Принадлежность профиля к бою не проверяется.
 */
export class ChatJoinUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatSubscriptions,
    ) {
    }

    execute(ws: WebSocket, battleIdValue: string | undefined): void {
        const battleId = parseChatBattleId(battleIdValue);

        this.chatWebsocketsRegistry.join(ws, battleId);
    }
}

export default ChatJoinUseCase;
