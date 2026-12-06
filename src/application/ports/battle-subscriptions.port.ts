import {WebSocket} from "ws";
import ProfileId from "../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../domain/battle/value-objects/battle-id.vo";

export interface BattleSubscriber {
    profileId: ProfileId;
    /** battleId.value → BattleId */
    battleIds: Map<string, BattleId>;
}

/**
 * Подписки websocket-соединений на баттлы.
 */
export interface BattleSubscriptions {
    getSocketContext(ws: WebSocket): BattleSubscriber | undefined;

    getBattleSockets(battleId: BattleId): Iterable<WebSocket> | null;

    hasBattleSockets(battleId: BattleId): boolean;

    subscribeBattle(ws: WebSocket, battleId: BattleId): void;

    unsubscribeBattle(battleId: BattleId): void;

    unregisterSocket(ws: WebSocket): void;
}

export default BattleSubscriptions;
