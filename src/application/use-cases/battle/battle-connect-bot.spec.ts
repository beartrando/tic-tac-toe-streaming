import {WebSocket} from "ws";
import {StateStore} from "@shared/state-store";
import BattleConnectBotUseCase from "./battle-connect-bot";
import SocketContext from "../../../infrastructure/websocket/types/socket-context";
import SocketEncoding from "../../../infrastructure/websocket/enums/socket-encoding";
import JobService from "../../../infrastructure/job/service";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

describe("BattleConnectBotUseCase", () => {
    function build() {
        const contexts = new StateStore<WebSocket, SocketContext>();
        const battleSockets = new StateStore<string, Set<WebSocket>>();
        const ws = {} as WebSocket;
        contexts.set(ws, {profileId: new ProfileId("p1"), battleIds: new Map(), encoding: SocketEncoding.PROTOBUF});
        battleSockets.set("b1", new Set([ws]));
        const jobService = {enqueue: jest.fn().mockResolvedValue(undefined)};
        const useCase = new BattleConnectBotUseCase(jobService as unknown as JobService, contexts, battleSockets, "bot-topic");

        return {useCase, jobService};
    }

    test("профиль сравнивается по значению: другой экземпляр того же ProfileId — бот вызывается", async () => {
        const {useCase, jobService} = build();

        await useCase.execute(new ProfileId("p1"), new BattleId("b1"));

        expect(jobService.enqueue).toHaveBeenCalledWith("bot-topic", expect.objectContaining({battleId: "b1"}));
    });

    test("чужой профиль — бот не вызывается", async () => {
        const {useCase, jobService} = build();

        await useCase.execute(new ProfileId("p2"), new BattleId("b1"));

        expect(jobService.enqueue).not.toHaveBeenCalled();
    });
});
