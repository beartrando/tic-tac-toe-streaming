import {WebSocket} from "ws";
import SocketEncoding from "../enums/socket-encoding";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

export interface ChatSocketContext {
    profileId: ProfileId;
    encoding: SocketEncoding;
    // ключи — строковые id боёв (сравнение по значению)
    battleIds: Set<string>;
}

/**
 * Подписки сокетов /chat на чаты боёв. Ключи — строки, не value-object'ы.
 */
export class ChatWebsocketsRegistry {
    private readonly contexts = new Map<WebSocket, ChatSocketContext>();
    private readonly battleSockets = new Map<string, Set<WebSocket>>();

    registerSocket(ws: WebSocket, profileId: ProfileId, encoding: SocketEncoding): void {
        if (this.contexts.has(ws)) {
            return;
        }

        this.contexts.set(ws, {profileId, encoding, battleIds: new Set()});
    }

    getSocketContext(ws: WebSocket): ChatSocketContext | undefined {
        return this.contexts.get(ws);
    }

    join(ws: WebSocket, battleId: BattleId): boolean {
        const context = this.contexts.get(ws);

        if (!context) {
            return false;
        }

        context.battleIds.add(battleId.value);

        let sockets = this.battleSockets.get(battleId.value);

        if (!sockets) {
            sockets = new Set<WebSocket>();
            this.battleSockets.set(battleId.value, sockets);
        }

        sockets.add(ws);

        return true;
    }

    getBattleSockets(battleId: BattleId): WebSocket[] {
        return [...(this.battleSockets.get(battleId.value) ?? [])];
    }

    closeBattle(battleId: BattleId): void {
        const sockets = this.battleSockets.get(battleId.value);

        if (!sockets) {
            return;
        }

        for (const ws of sockets) {
            this.contexts.get(ws)?.battleIds.delete(battleId.value);
        }

        this.battleSockets.delete(battleId.value);
    }

    unregisterSocket(ws: WebSocket): void {
        const context = this.contexts.get(ws);

        if (!context) {
            return;
        }

        for (const battleId of context.battleIds) {
            const sockets = this.battleSockets.get(battleId);

            if (!sockets) {
                continue;
            }

            sockets.delete(ws);

            if (sockets.size === 0) {
                this.battleSockets.delete(battleId);
            }
        }

        this.contexts.delete(ws);
    }
}

export default ChatWebsocketsRegistry;
