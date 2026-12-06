import ChatMessageBroadcaster from "./chat-message.broadcaster";
import type ChatWebsocketSender from "./chat-websocket.sender";
import ChatMessage from "../../../domain/chat/chat-message.entity";
import ChatText from "../../../domain/chat/value-objects/chat-text.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";

describe("ChatMessageBroadcaster", () => {
    test("рассылает proto сообщения подписанным на бой", () => {
        const broadcast = jest.fn();
        const now = new Date("2026-12-05T10:00:00Z");

        new ChatMessageBroadcaster({broadcast} as unknown as ChatWebsocketSender).broadcast(ChatMessage.create({
            battleId: new BattleId("battle-1"),
            authorProfileId: new ProfileId("profile-1"),
            text: new ChatText("hello"),
            sentAt: now,
        }));

        const [battleId, message] = broadcast.mock.calls[0];
        expect(battleId.value).toBe("battle-1");
        expect(message).toEqual({battleId: "battle-1", authorProfileId: "profile-1", text: "hello", sentAt: now});
    });
});
