import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import EngineCommands from "../../ports/engine-commands.port";

export class BattleLeaveUseCase {
    constructor(
        private readonly engine: EngineCommands,
    ) {
    }

    async execute(
        profileId: ProfileId,
        battleId: BattleId,
    ): Promise<void> {
        this.engine.leave(profileId, battleId);
    }
}

export default BattleLeaveUseCase;
