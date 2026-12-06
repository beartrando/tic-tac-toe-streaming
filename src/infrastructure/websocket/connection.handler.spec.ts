import type {RawData} from "ws";
import ConnectionHandler from "./connection.handler";
import SocketEncoding from "./enums/socket-encoding";
import type AuthService from "../auth/service";
import type AuthorizeProfileUseCase from "../../application/use-cases/auth/authorize-profile";
import type HeartbeatWebSocket from "./types/heartbeat-websocket";
import type WebsocketHandlerInterface from "./interfaces/websocket-handler.interface";
import type {WebsocketRequest} from "./interfaces/websocket-handler.interface";

type Listener = (data: unknown) => void;

function buildRouteHandler(): jest.Mocked<Required<WebsocketHandlerInterface>> {
    return {
        onConnect: jest.fn(),
        decode: jest.fn((data: RawData, _encoding: SocketEncoding): WebsocketRequest => JSON.parse(String(data))),
        onInvalidMessage: jest.fn(),
        handle: jest.fn().mockResolvedValue(undefined),
        onClose: jest.fn(),
    };
}

function build(options?: {url?: string; authorized?: boolean}) {
    const authService = {
        verifyAccessToken: jest.fn().mockReturnValue({value: "user-1"}),
    } as unknown as AuthService;

    const authorizeProfileUseCase = {
        execute: jest.fn().mockResolvedValue(options?.authorized ?? true),
    } as unknown as AuthorizeProfileUseCase;

    const handler = new ConnectionHandler(authService, authorizeProfileUseCase);

    const battleHandler = buildRouteHandler();
    const chatHandler = buildRouteHandler();

    handler.registerHandler("/battle", battleHandler);
    handler.registerHandler("/chat", chatHandler);

    const listeners: Record<string, Listener> = {};

    const ws = {
        on: jest.fn((event: string, listener: Listener) => {
            listeners[event] = listener;
        }),
        close: jest.fn(),
        readyState: 1,
    } as unknown as HeartbeatWebSocket;

    const req = {
        url: options?.url ?? "/battle?profileId=profile-1",
        headers: {
            host: "localhost",
            authorization: "Bearer token",
            "x-debug-json": "",
        },
    } as unknown as Parameters<ConnectionHandler["handle"]>[1];

    return {handler, ws, req, battleHandler, chatHandler, listeners, authorizeProfileUseCase};
}

describe("ConnectionHandler", () => {
    test("неизвестный маршрут — сокет закрыт до авторизации и регистрации", async () => {
        const {handler, ws, req, battleHandler, chatHandler, authorizeProfileUseCase} = build({url: "/unknown?profileId=p"});

        await handler.handle(ws, req);

        expect(ws.close).toHaveBeenCalled();
        expect(authorizeProfileUseCase.execute).not.toHaveBeenCalled();
        expect(battleHandler.onConnect).not.toHaveBeenCalled();
        expect(chatHandler.onConnect).not.toHaveBeenCalled();
    });

    test("профиль не авторизован — сокет закрыт, хендлер не подключён", async () => {
        const {handler, ws, req, battleHandler} = build({authorized: false});

        await handler.handle(ws, req);

        expect(ws.close).toHaveBeenCalled();
        expect(battleHandler.onConnect).not.toHaveBeenCalled();
    });

    test("маршрут /chat — сообщения и закрытие уходят в chat-хендлер", async () => {
        const {handler, ws, req, battleHandler, chatHandler, listeners} = build({url: "/chat?profileId=profile-1"});

        await handler.handle(ws, req);

        expect(chatHandler.onConnect).toHaveBeenCalledWith(ws, expect.objectContaining({value: "profile-1"}), SocketEncoding.PLAIN);

        listeners["message"]!(JSON.stringify({ping: {}}));
        listeners["close"]!(undefined);

        expect(chatHandler.handle).toHaveBeenCalledTimes(1);
        expect(chatHandler.onClose).toHaveBeenCalledWith(ws);
        expect(battleHandler.handle).not.toHaveBeenCalled();
    });

    test("сообщение не декодируется — onInvalidMessage, handle не вызывается", async () => {
        const {handler, ws, req, battleHandler, listeners} = build();

        await handler.handle(ws, req);

        listeners["message"]!("{broken");

        expect(battleHandler.onInvalidMessage).toHaveBeenCalledWith(ws, SocketEncoding.PLAIN);
        expect(battleHandler.handle).not.toHaveBeenCalled();
    });
});
