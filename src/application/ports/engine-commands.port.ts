import * as streamingProto from "../../contracts/proto/streaming";
import ProfileId from "../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../domain/battle/value-objects/battle-id.vo";

/**
 * Команды игрока в engine (поток баттлов).
 */
export interface EngineCommands {
    start(profileId: ProfileId, payload: streamingProto.BattleStart): void;

    move(profileId: ProfileId, payload: streamingProto.BattleMove): void;

    leave(profileId: ProfileId, battleId: BattleId): void;
}

export default EngineCommands;
