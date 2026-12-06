import {WebSocket} from "ws";
import ChatSubscriptions from "../../ports/chat-subscriptions.port";

export class ChatDisconnectUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatSubscriptions,
    ) {
    }

    execute(ws: WebSocket): void {
        this.chatWebsocketsRegistry.unregisterSocket(ws);
    }
}

export default ChatDisconnectUseCase;
