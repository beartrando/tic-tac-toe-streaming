import * as engineProto from "../../contracts/proto/engine";
import * as streamingProto from "../../contracts/proto/streaming";
import EngineCommands from "../../application/ports/engine-commands.port";
import ProfileId from "../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../domain/battle/value-objects/battle-id.vo";
import GrpcStreamService from "./service";

/** Команды игрока пишутся в двунаправленный gRPC-поток engine. */
export class GrpcStreamEngineCommands implements EngineCommands {
    constructor(private readonly streamService: GrpcStreamService<engineProto.BattleRequest>) {
    }

    start(profileId: ProfileId, payload: streamingProto.BattleStart): void {
        this.streamService.stream.write(engineProto.BattleRequest.create({
            start: engineProto.BattleStart.create({profileId: profileId.value, ...payload}),
        }));
    }

    move(profileId: ProfileId, payload: streamingProto.BattleMove): void {
        this.streamService.stream.write(engineProto.BattleRequest.create({
            move: engineProto.BattleMove.create({profileId: profileId.value, ...payload}),
        }));
    }

    leave(profileId: ProfileId, battleId: BattleId): void {
        this.streamService.stream.write(engineProto.BattleRequest.create({
            leave: engineProto.BattleLeave.create({battleId: battleId.value, profileId: profileId.value}),
        }));
    }
}

export default GrpcStreamEngineCommands;
