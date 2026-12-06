import BattleTimeoutCheckUseCase from "./battle-timeout-check";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import type BattleSubscriptions from "../../ports/battle-subscriptions.port";
import type {BattleNotifier} from "../../ports/notifiers.port";
import type BattleSnapshot from "../../ports/battle-snapshot";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusEnum from "../../../domain/battle/enums/battle-status.enum";
import * as battleProto from "../../../contracts/proto/battle";
import type ChatCloseBattleUseCase from "../chat/chat-close-battle";

function battlesResponse(
    items: battleProto.BattleObject[],
): battleProto.BattlesResponse {
    return battleProto.BattlesResponse.create({
        battles: battleProto.BattleList.create({items}),
    });
}

const STATUS: Partial<Record<battleProto.BattleStatus, BattleStatusEnum>> = {
    [battleProto.BattleStatus.STARTED]: BattleStatusEnum.Started,
    [battleProto.BattleStatus.FINISHED]: BattleStatusEnum.Finished,
    [battleProto.BattleStatus.CANCELLED]: BattleStatusEnum.Cancelled,
    [battleProto.BattleStatus.TIMEOUT]: BattleStatusEnum.TimeOut,
};

/** Ответ battle-сервиса глазами BattleGateway: null — сервис не ответил. */
function snapshots(response: battleProto.BattlesResponse | null): BattleSnapshot[] | null {
    if (!response?.battles) {
        return null;
    }

    return response.battles.items.map(payload => ({
        payload,
        entity: BattleEntity.create({
            id: new BattleId(payload.id),
            status: new BattleStatus(STATUS[payload.status]!),
        }),
    }));
}

function build(options?: {
    hasSockets?: boolean;
    response?: battleProto.BattlesResponse | null;
    maxMisses?: number;
}) {
    const getMany = jest.fn().mockResolvedValue(
        snapshots(options?.response === undefined ? battlesResponse([]) : options.response),
    );

    const battleGateway = {getMany};

    const hasBattleSockets = jest.fn().mockReturnValue(options?.hasSockets ?? true);
    const unsubscribeBattle = jest.fn();

    const registry = {
        hasBattleSockets,
        unsubscribeBattle,
    } as unknown as BattleSubscriptions;

    const send = jest.fn();
    const sender: BattleNotifier = {send};

    const closeChat = jest.fn();
    const chatCloseBattleUseCase = {execute: closeChat} as unknown as ChatCloseBattleUseCase;

    const useCase = new BattleTimeoutCheckUseCase(
        battleGateway,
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
        expect(getMany.mock.calls[0][0].map((id: BattleId) => id.value)).toEqual(["battle-1"]);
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
        getMany.mockResolvedValueOnce(snapshots(live));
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
