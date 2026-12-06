import {WebSocket} from "ws";
import ChatHandler from "./chat.handler";
import ChatWebsocketsRegistry from "../registers/chat-websockets.registry";
import ChatWebsocketSender from "../senders/chat-websocket.sender";
import ChatMessageBroadcaster from "../senders/chat-message.broadcaster";
import ChatJoinUseCase from "../../../application/use-cases/chat/chat-join";
import ChatSendUseCase from "../../../application/use-cases/chat/chat-send";
import ChatDisconnectUseCase from "../../../application/use-cases/chat/chat-disconnect";
import ChatCooldown from "../../../domain/chat/services/chat-cooldown";
import SocketEncoding from "../enums/socket-encoding";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import * as streamingProto from "../../../contracts/proto/streaming";
import {ErrorCode} from "../../../contracts/proto/common/error";

function socket(): WebSocket & {sent: unknown[]} {
    const sent: unknown[] = [];

    return {
        readyState: WebSocket.OPEN,
        send: jest.fn((data: string) => sent.push(JSON.parse(data))),
        sent,
    } as unknown as WebSocket & {sent: unknown[]};
}

function build() {
    const registry = new ChatWebsocketsRegistry();
    const sender = new ChatWebsocketSender(registry);
    const handler = new ChatHandler(
        registry,
        sender,
        new ChatJoinUseCase(registry),
        new ChatSendUseCase(new ChatCooldown(), new ChatMessageBroadcaster(sender)),
        new ChatDisconnectUseCase(registry),
    );

    const token = new SessionAccessToken("token");

    const connect = (profile: string) => {
        const ws = socket();
        const profileId = new ProfileId(profile);

        handler.onConnect(ws, profileId, SocketEncoding.PLAIN);

        const send = (request: Partial<streamingProto.ChatRequest>) =>
            handler.handle(ws, token, profileId, {traceparent: "", ...request}, SocketEncoding.PLAIN);

        return {ws, send};
    };

    return {handler, registry, connect};
}

describe("ChatHandler", () => {
    test("join + send — сообщение получают все подписанные, включая автора", async () => {
        const {connect} = build();
        const a = connect("p1");
        const b = connect("p2");
        const outsider = connect("p3");

        await a.send({join: {battleId: "b1"}});
        await b.send({join: {battleId: "b1"}});
        await a.send({send: {battleId: "b1", text: "hello"}});

        for (const client of [a, b]) {
            expect(client.ws.sent).toHaveLength(1);
            expect(client.ws.sent[0]).toMatchObject({
                message: {battleId: "b1", authorProfileId: "p1", text: "hello"},
            });
        }

        expect(outsider.ws.sent).toHaveLength(0);
    });

    test("send без join разрешён", async () => {
        const {connect} = build();
        const a = connect("p1");
        const b = connect("p2");

        await b.send({join: {battleId: "b1"}});
        await a.send({send: {battleId: "b1", text: "wow"}});

        expect(b.ws.sent[0]).toMatchObject({message: {authorProfileId: "p1", text: "wow"}});
        expect(a.ws.sent).toHaveLength(0);
    });

    test("кулдаун — ошибка VALIDATION_FAILED cooldown отправителю", async () => {
        const {connect} = build();
        const a = connect("p1");

        await a.send({join: {battleId: "b1"}});
        await a.send({send: {battleId: "b1", text: "hello"}});
        await a.send({send: {battleId: "b1", text: "hello"}});

        expect(a.ws.sent).toHaveLength(2);
        expect(a.ws.sent[1]).toMatchObject({error: {code: ErrorCode.VALIDATION_FAILED, details: "cooldown"}});
    });

    test("невалидный текст — ошибка, соединение не закрывается", async () => {
        const {connect} = build();
        const a = connect("p1");

        await a.send({send: {battleId: "b1", text: ""}});

        expect(a.ws.sent[0]).toMatchObject({error: {code: ErrorCode.VALIDATION_FAILED, details: "invalid_text"}});
    });

    test("ping — ответ ping", async () => {
        const {connect} = build();
        const a = connect("p1");

        await a.send({ping: {timestamp: undefined}});

        expect(a.ws.sent[0]).toMatchObject({ping: {}});
    });

    test("пустой запрос и onInvalidMessage — invalid_message", async () => {
        const {handler, connect} = build();
        const a = connect("p1");

        await a.send({});
        handler.onInvalidMessage(a.ws, SocketEncoding.PLAIN);

        expect(a.ws.sent).toEqual([
            expect.objectContaining({error: {code: ErrorCode.VALIDATION_FAILED, details: "invalid_message"}}),
            expect.objectContaining({error: {code: ErrorCode.VALIDATION_FAILED, details: "invalid_message"}}),
        ]);
    });

    test("onClose — сокет больше не получает рассылку", async () => {
        const {handler, connect} = build();
        const a = connect("p1");
        const b = connect("p2");

        await a.send({join: {battleId: "b1"}});
        handler.onClose(a.ws);
        await b.send({send: {battleId: "b1", text: "hello"}});

        expect(a.ws.sent).toHaveLength(0);
    });
});
