export enum ChatErrorReason {
    INVALID_BATTLE_ID = "invalid_battle_id",
    INVALID_TEXT = "invalid_text",
    COOLDOWN = "cooldown",
}

/**
 * Ошибка запроса к чату. Соединение не рвётся, клиенту уходит ErrorObject.
 */
export class ChatError extends Error {
    constructor(
        readonly reason: ChatErrorReason,
    ) {
        super(reason);
        this.name = "ChatError";
    }
}

export default ChatError;
