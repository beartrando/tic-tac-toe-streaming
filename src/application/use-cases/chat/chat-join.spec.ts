import {WebSocket} from "ws";
import ChatJoinUseCase from "./chat-join";
import ChatError from "../../../domain/chat/errors/chat.error";
import type ChatWebsocketsRegistry from "../../../infrastructure/websocket/registers/chat-websockets.registry";

describe("ChatJoinUseCase", () => {
    test("подписывает сокет на бой", () => {
        const join = jest.fn();
        const useCase = new ChatJoinUseCase({join} as unknown as ChatWebsocketsRegistry);
        const ws = {} as WebSocket;

        useCase.execute(ws, "battle-1");

        expect(join).toHaveBeenCalledWith(ws, expect.objectContaining({value: "battle-1"}));
    });

    test("пустой battleId — ChatError, подписки нет", () => {
        const join = jest.fn();
        const useCase = new ChatJoinUseCase({join} as unknown as ChatWebsocketsRegistry);

        expect(() => useCase.execute({} as WebSocket, "")).toThrow(ChatError);
        expect(join).not.toHaveBeenCalled();
    });
});
