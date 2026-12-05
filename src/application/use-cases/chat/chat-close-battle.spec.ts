import ChatCloseBattleUseCase from "./chat-close-battle";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import type ChatWebsocketsRegistry from "../../../infrastructure/websocket/registers/chat-websockets.registry";

describe("ChatCloseBattleUseCase", () => {
    test("закрывает чат боя и сбрасывает кулдауны", () => {
        const closeBattle = jest.fn();
        const cooldown = new ChatCooldown();
        const profile = new ProfileId("p1");

        cooldown.tryAcquire(profile, new BattleId("b1"), 0);

        const useCase = new ChatCloseBattleUseCase({closeBattle} as unknown as ChatWebsocketsRegistry, cooldown);

        useCase.execute(new BattleId("b1"));

        expect(closeBattle.mock.calls[0][0].value).toBe("b1");
        expect(cooldown.tryAcquire(profile, new BattleId("b1"), 1)).toBe(true);
    });
});
