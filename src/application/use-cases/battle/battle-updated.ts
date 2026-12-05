import * as battleProto from "../../../contracts/proto/battle";
import BattleWebsocketSender from "../../../infrastructure/websocket/senders/battle-websocket.sender";
import {TimerService} from "@shared/timer";
import BattleWebsocketsRegistry from "../../../infrastructure/websocket/registers/battle-websockets.registry";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattleProtoMapper from "../../../infrastructure/grpc/mappers/battle.proto.mapper";
import ChatCloseBattleUseCase from "../chat/chat-close-battle";

export class BattleUpdatedUseCase {
    constructor(
        private readonly battleWebsocketSender: BattleWebsocketSender,
        private readonly battleWebsocketsRegistry: BattleWebsocketsRegistry,
        private readonly chatCloseBattleUseCase: ChatCloseBattleUseCase,
        // private readonly timerService: TimerService,
    ) {
    }

    async execute(
        battle: battleProto.BattleObject,
    ): Promise<void> {
        // logger.log(battle);
        // this.battleWebsocketsRegistry.getBattleSockets(new BattleId(battle.id));
        // this.timerService.restart(ws);

        this.battleWebsocketSender.send(battle);

        const battleEntity = BattleProtoMapper.toDomain(battle);

        if (battleEntity.isTerminated()) {
            this.battleWebsocketsRegistry.unsubscribeBattle(battleEntity.id);
            this.chatCloseBattleUseCase.execute(battleEntity.id);
        }

    }
}

export default BattleUpdatedUseCase;
