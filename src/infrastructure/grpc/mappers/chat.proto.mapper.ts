import * as streamingProto from "../../../contracts/proto/streaming";
import ChatMessage from "../../../domain/chat/chat-message.entity";

export class ChatProtoMapper {
    static toProto(message: ChatMessage): streamingProto.ChatMessage {
        return streamingProto.ChatMessage.create({
            battleId: message.battleId.value,
            authorProfileId: message.authorProfileId.value,
            text: message.text.value,
            sentAt: message.sentAt,
        });
    }
}

export default ChatProtoMapper;
