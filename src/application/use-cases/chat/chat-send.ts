import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import ChatText from "../../../domain/chat/value-objects/chat-text.vo";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import ChatMessage from "../../../domain/chat/chat-message.entity";
import ChatError, {ChatErrorReason} from "../../../domain/chat/errors/chat.error";
import ChatWebsocketSender from "../../../infrastructure/websocket/senders/chat-websocket.sender";
import ChatProtoMapper from "../../../infrastructure/grpc/mappers/chat.proto.mapper";
import parseChatBattleId from "./parse-battle-id";

/**
 * Отправка сообщения в чат боя: валидация, кулдаун по (профиль, бой),
 * рассылка всем подписанным на бой сокетам. join для отправки не нужен.
 */
export class ChatSendUseCase {
    constructor(
        private readonly chatCooldown: ChatCooldown,
        private readonly chatWebsocketSender: ChatWebsocketSender,
    ) {
    }

    execute(
        profileId: ProfileId,
        battleIdValue: string | undefined,
        textValue: string | undefined,
        now: Date = new Date(),
    ): void {
        const battleId = parseChatBattleId(battleIdValue);

        let text: ChatText;

        try {
            text = new ChatText(textValue ?? "");
        } catch {
            throw new ChatError(ChatErrorReason.INVALID_TEXT);
        }

        if (!this.chatCooldown.tryAcquire(profileId, battleId, now.getTime())) {
            throw new ChatError(ChatErrorReason.COOLDOWN);
        }

        const message = ChatMessage.create({
            battleId,
            authorProfileId: profileId,
            text,
            sentAt: now,
        });

        this.chatWebsocketSender.broadcast(battleId, ChatProtoMapper.toProto(message));
    }
}

export default ChatSendUseCase;
