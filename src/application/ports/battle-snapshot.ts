import * as battleProto from "../../contracts/proto/battle";
import BattleEntity from "../../domain/battle/battle.entity";

/**
 * Баттл, пришедший от engine/battle/matchmaking: доменная часть — для решений,
 * исходный объект — для пересылки клиентам без потерь.
 */
export interface BattleSnapshot {
    entity: BattleEntity;
    payload: battleProto.BattleObject;
}

export default BattleSnapshot;
