import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ChatError, {ChatErrorReason} from "../../../domain/chat/errors/chat.error";

export function parseChatBattleId(value: string | undefined): BattleId {
    try {
        return new BattleId(value ?? "");
    } catch {
        throw new ChatError(ChatErrorReason.INVALID_BATTLE_ID);
    }
}

export default parseChatBattleId;
