import * as battleProto from "../../contracts/proto/battle";
import ChatMessage from "../../domain/chat/chat-message.entity";

/** Рассылка состояния баттла подписанным клиентам. */
export interface BattleNotifier {
    send(battle: battleProto.BattleObject): void;
}

/** Рассылка сообщения чата подписанным на бой клиентам. */
export interface ChatBroadcaster {
    broadcast(message: ChatMessage): void;
}
