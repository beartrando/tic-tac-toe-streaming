import {WebSocket} from "ws";
import {StateStore} from "@shared/state-store";
import BattleWebsocketsRegistry from "./battle-websockets.registry";
import SocketEncoding from "../enums/socket-encoding";
import SocketContext from "../types/socket-context";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

function build() {
    const registry = new BattleWebsocketsRegistry(
        new StateStore<WebSocket, SocketContext>(),
        new StateStore<string, Set<WebSocket>>(),
    );
    const ws = {} as WebSocket;
    registry.registerSocket(ws, new ProfileId("p1"), SocketEncoding.PROTOBUF);

    return {registry, ws};
}

describe("BattleWebsocketsRegistry", () => {
    test("отписка другим экземпляром BattleId очищает battleIds сокета", () => {
        const {registry, ws} = build();

        registry.subscribeBattle(ws, new BattleId("b1"));
        registry.unsubscribeWsBattle(ws, new BattleId("b1"));

        expect(registry.getSocketContext(ws)!.battleIds.size).toBe(0);
        expect(registry.hasSubscriptions(ws)).toBe(false);
        expect(registry.hasBattleSockets(new BattleId("b1"))).toBe(false);
    });

    test("unsubscribeBattle (завершение боя) убирает бой у всех сокетов", () => {
        const {registry, ws} = build();
        const other = {} as WebSocket;
        registry.registerSocket(other, new ProfileId("p2"), SocketEncoding.PROTOBUF);

        registry.subscribeBattle(ws, new BattleId("b1"));
        registry.subscribeBattle(other, new BattleId("b1"));
        registry.subscribeBattle(ws, new BattleId("b2"));

        registry.unsubscribeBattle(new BattleId("b1"));

        expect([...registry.getSocketContext(ws)!.battleIds.keys()]).toEqual(["b2"]);
        expect(registry.getSocketContext(other)!.battleIds.size).toBe(0);
    });

    test("повторная подписка на тот же бой не дублирует его", () => {
        const {registry, ws} = build();

        registry.subscribeBattle(ws, new BattleId("b1"));
        registry.subscribeBattle(ws, new BattleId("b1"));

        expect(registry.getSocketContext(ws)!.battleIds.size).toBe(1);
    });

    test("повторная регистрация тем же профилем (другой экземпляр ProfileId) — без ошибки", () => {
        const {registry, ws} = build();

        expect(() => registry.registerSocket(ws, new ProfileId("p1"), SocketEncoding.PROTOBUF)).not.toThrow();
        expect(() => registry.registerSocket(ws, new ProfileId("p2"), SocketEncoding.PROTOBUF)).toThrow("Broken socket context");
    });
});
