import {WebSocket} from "ws";
import {TimerService} from "@shared/timer";
import BattleHandler from "./battle.handler";
import SocketEncoding from "../enums/socket-encoding";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import * as streamingProto from "../../../contracts/proto/streaming";
import type BattleWebsocketsRegistry from "../registers/battle-websockets.registry";
import type WebsocketDisconnectUseCase from "../../../application/use-cases/websocket/websocket-disconnect";

function build() {
    const battleIds = new Map([
        ["battle-1", new BattleId("battle-1")],
        ["battle-2", new BattleId("battle-2")],
    ]);
    const profileId = new ProfileId("profile-1");

    const registry = {
        registerSocket: jest.fn(),
        getSocketContext: jest.fn().mockReturnValue({profileId, battleIds, encoding: SocketEncoding.PLAIN}),
    } as unknown as BattleWebsocketsRegistry;

    const battleTimerService = {
        start: jest.fn(),
        restart: jest.fn(),
        stop: jest.fn(),
    } as unknown as TimerService<string, BattleId>;

    const websocketTimerService = {
        restart: jest.fn(),
    } as unknown as TimerService<WebSocket, WebSocket>;

    const disconnect = {execute: jest.fn().mockResolvedValue(undefined)} as unknown as WebsocketDisconnectUseCase;

    const useCase = () => ({execute: jest.fn()}) as never;

    const handler = new BattleHandler(
        websocketTimerService,
        battleTimerService,
        registry,
        disconnect,
        useCase(),
        useCase(),
        useCase(),
        useCase(),
        useCase(),
    );

    const ws = {} as WebSocket;

    return {handler, ws, profileId, registry, battleTimerService, disconnect, battleIds};
}

describe("BattleHandler — жизненный цикл сокета", () => {
    test("onConnect регистрирует сокет в реестре боёв", () => {
        const {handler, ws, profileId, registry} = build();

        handler.onConnect(ws, profileId, SocketEncoding.PROTOBUF);

        expect(registry.registerSocket).toHaveBeenCalledWith(ws, profileId, SocketEncoding.PROTOBUF);
    });

    test("входящий пакет рестартует таймер каждого баттла сокета", async () => {
        const {handler, ws, profileId, battleTimerService, battleIds} = build();

        await handler.handle(
            ws,
            new SessionAccessToken("token"),
            profileId,
            streamingProto.BattleRequest.create({ping: {}}),
        );

        expect(battleTimerService.restart).toHaveBeenCalledTimes(battleIds.size);

        const restartedKeys = (battleTimerService.restart as jest.Mock).mock.calls.map(([key]) => key);

        expect(restartedKeys.sort()).toEqual(["battle-1", "battle-2"]);

        for (const [, entity] of (battleTimerService.restart as jest.Mock).mock.calls) {
            expect(entity).toBeInstanceOf(BattleId);
        }
    });

    test("onClose запускает disconnect", () => {
        const {handler, ws, disconnect} = build();

        handler.onClose(ws);

        expect(disconnect.execute).toHaveBeenCalledWith(ws);
    });
});
