import * as streamingProto from "../../../contracts/proto/streaming";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import EngineCommands from "../../ports/engine-commands.port";

export class BattleMoveUseCase {
    constructor(
        private readonly engine: EngineCommands,
    ) {
    }

    async execute(
        profileId: ProfileId,
        payload: streamingProto.BattleMove,
    ): Promise<void> {
        this.engine.move(profileId, payload);
    }
}

export default BattleMoveUseCase;
