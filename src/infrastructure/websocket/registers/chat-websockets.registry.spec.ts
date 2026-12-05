import {WebSocket} from "ws";
import ChatWebsocketsRegistry from "./chat-websockets.registry";
import SocketEncoding from "../enums/socket-encoding";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

function socket(): WebSocket {
    return {} as WebSocket;
}

describe("ChatWebsocketsRegistry", () => {
    test("join незарегистрированного сокета игнорируется", () => {
        const registry = new ChatWebsocketsRegistry();
        const ws = socket();

        expect(registry.join(ws, new BattleId("b1"))).toBe(false);
        expect(registry.getBattleSockets(new BattleId("b1"))).toEqual([]);
    });

    test("подписки сравниваются по значению id", () => {
        const registry = new ChatWebsocketsRegistry();
        const ws = socket();

        registry.registerSocket(ws, new ProfileId("p1"), SocketEncoding.PROTOBUF);
        registry.join(ws, new BattleId("b1"));
        registry.join(ws, new BattleId("b1"));

        expect(registry.getBattleSockets(new BattleId("b1"))).toEqual([ws]);
        expect(registry.getSocketContext(ws)?.battleIds.size).toBe(1);
    });

    test("closeBattle отписывает все сокеты боя", () => {
        const registry = new ChatWebsocketsRegistry();
        const a = socket();
        const b = socket();

        registry.registerSocket(a, new ProfileId("p1"), SocketEncoding.PROTOBUF);
        registry.registerSocket(b, new ProfileId("p2"), SocketEncoding.PROTOBUF);
        registry.join(a, new BattleId("b1"));
        registry.join(b, new BattleId("b1"));
        registry.join(a, new BattleId("b2"));

        registry.closeBattle(new BattleId("b1"));

        expect(registry.getBattleSockets(new BattleId("b1"))).toEqual([]);
        expect([...registry.getSocketContext(a)!.battleIds]).toEqual(["b2"]);
        expect(registry.getSocketContext(b)!.battleIds.size).toBe(0);
    });

    test("unregisterSocket убирает сокет из всех боёв и пустые бои", () => {
        const registry = new ChatWebsocketsRegistry();
        const a = socket();
        const b = socket();

        registry.registerSocket(a, new ProfileId("p1"), SocketEncoding.PROTOBUF);
        registry.registerSocket(b, new ProfileId("p2"), SocketEncoding.PROTOBUF);
        registry.join(a, new BattleId("b1"));
        registry.join(b, new BattleId("b1"));
        registry.join(a, new BattleId("b2"));

        registry.unregisterSocket(a);

        expect(registry.getSocketContext(a)).toBeUndefined();
        expect(registry.getBattleSockets(new BattleId("b1"))).toEqual([b]);
        expect(registry.getBattleSockets(new BattleId("b2"))).toEqual([]);
    });
});
