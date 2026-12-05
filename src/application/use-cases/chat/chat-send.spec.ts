import ChatSendUseCase from "./chat-send";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import ChatError, {ChatErrorReason} from "../../../domain/chat/errors/chat.error";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import type ChatWebsocketSender from "../../../infrastructure/websocket/senders/chat-websocket.sender";

function build() {
    const broadcast = jest.fn();
    const sender = {broadcast} as unknown as ChatWebsocketSender;
    const useCase = new ChatSendUseCase(new ChatCooldown(), sender);

    return {useCase, broadcast};
}

function reasonOf(fn: () => void): ChatErrorReason | undefined {
    try {
        fn();
    } catch (e) {
        return e instanceof ChatError ? e.reason : undefined;
    }
    return undefined;
}

describe("ChatSendUseCase", () => {
    const profileId = new ProfileId("profile-1");

    test("рассылает сообщение с автором и временем сервера", () => {
        const {useCase, broadcast} = build();
        const now = new Date("2026-12-05T10:00:00Z");

        useCase.execute(profileId, "battle-1", "hello", now);

        expect(broadcast).toHaveBeenCalledTimes(1);

        const [battleId, message] = broadcast.mock.calls[0];

        expect(battleId.value).toBe("battle-1");
        expect(message).toEqual({
            battleId: "battle-1",
            authorProfileId: "profile-1",
            text: "hello",
            sentAt: now,
        });
    });

    test("повтор раньше 5с — cooldown, рассылки нет", () => {
        const {useCase, broadcast} = build();

        useCase.execute(profileId, "battle-1", "hello", new Date(0));

        expect(reasonOf(() => useCase.execute(profileId, "battle-1", "wow", new Date(4999))))
            .toBe(ChatErrorReason.COOLDOWN);
        expect(broadcast).toHaveBeenCalledTimes(1);
    });

    test.each([
        ["", "hello", ChatErrorReason.INVALID_BATTLE_ID],
        [undefined, "hello", ChatErrorReason.INVALID_BATTLE_ID],
        ["battle-1", "", ChatErrorReason.INVALID_TEXT],
        ["battle-1", "a".repeat(33), ChatErrorReason.INVALID_TEXT],
    ])("battleId=%p text=%p — %s", (battleId, text, reason) => {
        const {useCase, broadcast} = build();

        expect(reasonOf(() => useCase.execute(profileId, battleId, text))).toBe(reason);
        expect(broadcast).not.toHaveBeenCalled();
    });

    test("невалидный запрос не расходует кулдаун", () => {
        const {useCase, broadcast} = build();

        reasonOf(() => useCase.execute(profileId, "battle-1", "", new Date(0)));
        useCase.execute(profileId, "battle-1", "hello", new Date(1));

        expect(broadcast).toHaveBeenCalledTimes(1);
    });
});
