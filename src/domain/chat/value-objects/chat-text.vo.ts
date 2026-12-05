/**
 * Текст сообщения чата боя. Streaming его не интерпретирует (ключ эмоции и т.п.),
 * только проверяет непустоту и длину.
 */
export class ChatText {
    static readonly MAX_LENGTH = 32;

    constructor(
        readonly value: string,
    ) {
        if (!value || !value.trim()) {
            throw new Error("ChatText cannot be empty");
        }

        if (value.length > ChatText.MAX_LENGTH) {
            throw new Error(`ChatText cannot be longer than ${ChatText.MAX_LENGTH} characters`);
        }
    }

    toString(): string {
        return this.value;
    }
}

export default ChatText;
