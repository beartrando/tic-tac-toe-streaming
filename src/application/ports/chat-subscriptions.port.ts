import {WebSocket} from "ws";
import BattleId from "../../domain/battle/value-objects/battle-id.vo";

/**
 * Подписки websocket-соединений на чаты боёв.
 */
export interface ChatSubscriptions {
    join(ws: WebSocket, battleId: BattleId): boolean;

    closeBattle(battleId: BattleId): void;

    unregisterSocket(ws: WebSocket): void;
}

export default ChatSubscriptions;
