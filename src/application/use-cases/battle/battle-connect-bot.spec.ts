import {WebSocket} from "ws";
import BattleConnectBotUseCase from "./battle-connect-bot";
import BattleSubscriptions from "../../ports/battle-subscriptions.port";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

describe("BattleConnectBotUseCase", () => {
    function build() {
        const ws = {} as WebSocket;
        const subscriptions = {
            getBattleSockets: jest.fn((battleId: BattleId) => battleId.value === "b1" ? new Set([ws]) : null),
            getSocketContext: jest.fn().mockReturnValue({profileId: new ProfileId("p1"), battleIds: new Map()}),
        } as unknown as BattleSubscriptions;
        const botRequests = {requestBot: jest.fn().mockResolvedValue(undefined)};
        const useCase = new BattleConnectBotUseCase(botRequests, subscriptions);

        return {useCase, botRequests};
    }

    test("профиль сравнивается по значению: другой экземпляр того же ProfileId — бот вызывается", async () => {
        const {useCase, botRequests} = build();

        await useCase.execute(new ProfileId("p1"), new BattleId("b1"));

        expect(botRequests.requestBot).toHaveBeenCalledWith(new BattleId("b1"));
    });

    test("чужой профиль — бот не вызывается", async () => {
        const {useCase, botRequests} = build();

        await useCase.execute(new ProfileId("p2"), new BattleId("b1"));

        expect(botRequests.requestBot).not.toHaveBeenCalled();
    });

    test("на баттл никто не подписан — бот не вызывается", async () => {
        const {useCase, botRequests} = build();

        await useCase.execute(new ProfileId("p1"), new BattleId("b2"));

        expect(botRequests.requestBot).not.toHaveBeenCalled();
    });
});
