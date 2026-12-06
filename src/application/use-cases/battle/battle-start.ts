import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import * as streamingProto from "../../../contracts/proto/streaming";
import EngineCommands from "../../ports/engine-commands.port";

export class BattleStartUseCase {
    constructor(
        private readonly engine: EngineCommands,
    ) {
    }

    async execute(
        profileId: ProfileId,
        payload: streamingProto.BattleStart,
    ): Promise<void> {
        this.engine.start(profileId, payload);
    }
}

export default BattleStartUseCase;
