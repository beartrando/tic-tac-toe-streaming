import {ChatBroadcaster} from "../../../application/ports/notifiers.port";
import ChatMessage from "../../../domain/chat/chat-message.entity";
import ChatProtoMapper from "../../grpc/mappers/chat.proto.mapper";
import ChatWebsocketSender from "./chat-websocket.sender";

export class ChatMessageBroadcaster implements ChatBroadcaster {
    constructor(private readonly sender: ChatWebsocketSender) {
    }

    broadcast(message: ChatMessage): void {
        this.sender.broadcast(message.battleId, ChatProtoMapper.toProto(message));
    }
}

export default ChatMessageBroadcaster;
