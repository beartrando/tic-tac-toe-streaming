import SocketEncoding from "../enums/socket-encoding";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

export type SocketContext = {
    profileId: ProfileId;
    /** battleId.value → BattleId (ключ — строка: VO сравниваются по значению, а не по ссылке) */
    battleIds: Map<string, BattleId>;
    encoding: SocketEncoding;
}

export default SocketContext;
