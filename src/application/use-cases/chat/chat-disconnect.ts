import {WebSocket} from "ws";
import ChatWebsocketsRegistry from "../../../infrastructure/websocket/registers/chat-websockets.registry";

export class ChatDisconnectUseCase {
    constructor(
        private readonly chatWebsocketsRegistry: ChatWebsocketsRegistry,
    ) {
    }

    execute(ws: WebSocket): void {
        this.chatWebsocketsRegistry.unregisterSocket(ws);
    }
}

export default ChatDisconnectUseCase;
