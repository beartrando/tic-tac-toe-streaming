import BattleTimeoutCheckUseCase from "./battle-timeout-check";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import type BattleClient from "../../../infrastructure/grpc/clients/battle.client";
import type BattleWebsocketsRegistry from "../../../infrastructure/websocket/registers/battle-websockets.registry";
import type BattleWebsocketSender from "../../../infrastructure/websocket/senders/battle-websocket.sender";
import * as battleProto from "../../../contracts/proto/battle";
import type ChatCloseBattleUseCase from "../chat/chat-close-battle";

function battlesResponse(
    items: battleProto.BattleObject[],
): battleProto.BattlesResponse {
    return battleProto.BattlesResponse.create({
        battles: battleProto.BattleList.create({items}),
    });
}

function build(options?: {
    hasSockets?: boolean;
    response?: battleProto.BattlesResponse | null;
    maxMisses?: number;
}) {
    const getMany = jest.fn().mockResolvedValue(
        options?.response ?? battlesResponse([]),
    );

    const battleClient = {getMany} as unknown as BattleClient;

    const hasBattleSockets = jest.fn().mockReturnValue(options?.hasSockets ?? true);
    const unsubscribeBattle = jest.fn();

    const registry = {
        hasBattleSockets,
        unsubscribeBattle,
    } as unknown as BattleWebsocketsRegistry;

    const send = jest.fn();
    const sender = {send} as unknown as BattleWebsocketSender;

    const closeChat = jest.fn();
    const chatCloseBattleUseCase = {execute: closeChat} as unknown as ChatCloseBattleUseCase;

    const useCase = new BattleTimeoutCheckUseCase(
        battleClient,
        registry,
        sender,
        chatCloseBattleUseCase,
        options?.maxMisses,
    );

    return {useCase, getMany, hasBattleSockets, unsubscribeBattle, send, closeChat};
}

describe("BattleTimeoutCheckUseCase", () => {
    const battleId = new BattleId("battle-1");

    test("баттл без сокетов — наблюдать нечего, battle не опрашивается", async () => {
        const {useCase, getMany, hasBattleSockets} = build({hasSockets: false});

        await expect(useCase.execute(battleId)).resolves.toBe(true);

        expect(hasBattleSockets).toHaveBeenCalledWith(battleId);
        expect(getMany).not.toHaveBeenCalled();
    });

    test("живой баттл — возвращаем false, клиентам ничего не шлём", async () => {
        const {useCase, getMany, send, unsubscribeBattle} = build({
            response: battlesResponse([
                battleProto.BattleObject.create({
                    id: "battle-1",
                    status: battleProto.BattleStatus.STARTED,
                }),
            ]),
        });

        await expect(useCase.execute(battleId)).resolves.toBe(false);

        expect(getMany).toHaveBeenCalledTimes(1);
        expect(getMany.mock.calls[0][0].battleIds).toEqual(["battle-1"]);
        expect(send).not.toHaveBeenCalled();
        expect(unsubscribeBattle).not.toHaveBeenCalled();
    });

    test("TimeOut — push клиентам, отписка, опрос прекращаем", async () => {
        const timedOutBattle = battleProto.BattleObject.create({
            id: "battle-1",
            status: battleProto.BattleStatus.TIMEOUT,
        });

        const {useCase, send, unsubscribeBattle, closeChat} = build({
            response: battlesResponse([timedOutBattle]),
        });

        await expect(useCase.execute(battleId)).resolves.toBe(true);

        expect(send).toHaveBeenCalledWith(timedOutBattle);
        expect(unsubscribeBattle).toHaveBeenCalledTimes(1);
        expect(unsubscribeBattle.mock.calls[0][0].value).toBe("battle-1");
        expect(closeChat).toHaveBeenCalledTimes(1);
        expect(closeChat.mock.calls[0][0].value).toBe("battle-1");
    });

    test.each([
        battleProto.BattleStatus.FINISHED,
        battleProto.BattleStatus.CANCELLED,
    ])("терминальный статус %s — push и отписка", async (status) => {
        const {useCase, send, unsubscribeBattle} = build({
            response: battlesResponse([
                battleProto.BattleObject.create({id: "battle-1", status}),
            ]),
        });

        await expect(useCase.execute(battleId)).resolves.toBe(true);

        expect(send).toHaveBeenCalledTimes(1);
        expect(unsubscribeBattle).toHaveBeenCalledTimes(1);
    });

    test("battle не ответил — остаёмся в опросе", async () => {
        const {useCase} = build({response: null});

        await expect(useCase.execute(battleId)).resolves.toBe(false);
    });

    test("пустой ответ — остаёмся в опросе", async () => {
        const {useCase, send, unsubscribeBattle} = build({
            response: battlesResponse([]),
        });

        await expect(useCase.execute(battleId)).resolves.toBe(false);

        expect(send).not.toHaveBeenCalled();
        expect(unsubscribeBattle).not.toHaveBeenCalled();
    });

    test("battle не знает баттл maxMisses раз подряд — опрос прекращаем", async () => {
        const {useCase, send} = build({response: battlesResponse([]), maxMisses: 3});

        await expect(useCase.execute(battleId)).resolves.toBe(false);
        await expect(useCase.execute(battleId)).resolves.toBe(false);
        await expect(useCase.execute(battleId)).resolves.toBe(true);

        expect(send).not.toHaveBeenCalled();
    });

    test("баттл появился в battle — счётчик промахов сбрасывается", async () => {
        const live = battlesResponse([
            battleProto.BattleObject.create({id: "battle-1", status: battleProto.BattleStatus.STARTED}),
        ]);
        const {useCase, getMany} = build({response: battlesResponse([]), maxMisses: 2});

        await expect(useCase.execute(battleId)).resolves.toBe(false);
        getMany.mockResolvedValueOnce(live);
        await expect(useCase.execute(battleId)).resolves.toBe(false);
        // после сброса снова нужно 2 промаха подряд
        await expect(useCase.execute(battleId)).resolves.toBe(false);
        await expect(useCase.execute(battleId)).resolves.toBe(true);
    });

    test("в ответе чужой баттл — считается промахом", async () => {
        const {useCase, send} = build({
            response: battlesResponse([
                battleProto.BattleObject.create({id: "other", status: battleProto.BattleStatus.CANCELLED}),
            ]),
            maxMisses: 1,
        });

        await expect(useCase.execute(battleId)).resolves.toBe(true);
        expect(send).not.toHaveBeenCalled();
    });
});
