import * as grpc from "@grpc/grpc-js";
import logger from "@shared/logger";

import * as battleProto from "../../../contracts/proto/battle";
import BattleClient from "../../../infrastructure/grpc/clients/battle.client";
import BattleProtoMapper from "../../../infrastructure/grpc/mappers/battle.proto.mapper";
import BattleWebsocketsRegistry from "../../../infrastructure/websocket/registers/battle-websockets.registry";
import BattleWebsocketSender from "../../../infrastructure/websocket/senders/battle-websocket.sender";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ChatCloseBattleUseCase from "../chat/chat-close-battle";

/**
 * Один цикл опроса battle-сервиса о конкретном баттле.
 *
 * Если баттл стал терминальным (Finished/Cancelled/TimeOut) — финальный
 * статус пушится клиентам, сокеты отписываются от баттла.
 *
 * Баттла может не быть в battle-сервисе (ждёт соперника — живёт только в matchmaking;
 * брошенный matchmaking отменяет и передаёт в battle). Если battle не знает баттл
 * `maxMisses` опросов подряд — опрос прекращается.
 *
 * @returns true — наблюдать за баттлом больше не нужно (терминальный статус,
 *          сокетов на баттл не осталось или баттл так и не появился в battle);
 *          false — баттл жив, опрос продолжается.
 */
export class BattleTimeoutCheckUseCase {
    /** battleId → сколько опросов подряд battle-сервис не знает баттл */
    private readonly misses = new Map<string, number>();

    constructor(
        private readonly battleClient: BattleClient,
        private readonly battleWebsocketsRegistry: BattleWebsocketsRegistry,
        private readonly battleWebsocketSender: BattleWebsocketSender,
        private readonly chatCloseBattleUseCase: ChatCloseBattleUseCase,
        private readonly maxMisses: number = 30,
    ) {
    }

    async execute(battleId: BattleId): Promise<boolean> {
        if (!this.battleWebsocketsRegistry.hasBattleSockets(battleId)) {
            this.misses.delete(battleId.value);
            return true;
        }

        const response = await this.battleClient.getMany(
            battleProto.BattleIdsRequest.create({battleIds: [battleId.value]}),
            new grpc.Metadata(),
        );

        if (!response?.battles) {
            logger.warn(`⏱ Battle timeout check: no battles in response (requested=${battleId.value})`);
            return false;
        }

        const battleObject = response.battles.items.find(item => item.id === battleId.value);

        if (!battleObject) {
            return this.miss(battleId);
        }

        this.misses.delete(battleId.value);

        const battle = BattleProtoMapper.toDomain(battleObject);

        if (!battle.isTerminated()) {
            return false;
        }

        this.battleWebsocketSender.send(battleObject);
        this.battleWebsocketsRegistry.unsubscribeBattle(battle.id);
        this.chatCloseBattleUseCase.execute(battle.id);

        logger.info(
            `⏱ Battle ${battleObject.id} is terminated (status=${battleObject.status}): sockets unsubscribed`,
        );

        return true;
    }

    private miss(battleId: BattleId): boolean {
        const misses = (this.misses.get(battleId.value) ?? 0) + 1;

        if (misses < this.maxMisses) {
            this.misses.set(battleId.value, misses);
            return false;
        }

        this.misses.delete(battleId.value);
        logger.warn(`⏱ Battle ${battleId.value} is unknown to battle service after ${misses} polls: polling stopped`);

        return true;
    }
}

export default BattleTimeoutCheckUseCase;
