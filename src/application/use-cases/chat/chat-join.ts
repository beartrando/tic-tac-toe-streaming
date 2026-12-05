import {WebSocket} from "ws";
import ChatWebsocketsRegistry from "../../../infrastructure/websocket/registers/chat-websockets.registry";
import parseChatBattleId from "./parse-battle-id";

/**
 * Подписка сокета на чат боя. Принадлежность профиля к бою не проверяется.
 */
export class ChatJoinUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatWebsocketsRegistry,
    ) {
    }

    execute(ws: WebSocket, battleIdValue: string | undefined): void {
        const battleId = parseChatBattleId(battleIdValue);

        this.chatWebsocketsRegistry.join(ws, battleId);
    }
}

export default ChatJoinUseCase;
