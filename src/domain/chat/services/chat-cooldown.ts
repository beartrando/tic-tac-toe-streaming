import ProfileId from "../../profile/value-objects/profile-id.vo";
import BattleId from "../../battle/value-objects/battle-id.vo";

/**
 * Кулдаун отправки сообщений в чат: не чаще одного сообщения
 * в COOLDOWN_MS на пару (профиль, бой). Состояние — в памяти инстанса.
 */
export class ChatCooldown {
    static readonly COOLDOWN_MS = 5000;

    // battleId -> profileId -> время последней отправки (ms)
    private readonly lastSentAt = new Map<string, Map<string, number>>();

    tryAcquire(profileId: ProfileId, battleId: BattleId, now: number): boolean {
        let byProfile = this.lastSentAt.get(battleId.value);

        const last = byProfile?.get(profileId.value);

        if (last !== undefined && now - last < ChatCooldown.COOLDOWN_MS) {
            return false;
        }

        if (!byProfile) {
            byProfile = new Map<string, number>();
            this.lastSentAt.set(battleId.value, byProfile);
        }

        byProfile.set(profileId.value, now);

        return true;
    }

    forgetBattle(battleId: BattleId): void {
        this.lastSentAt.delete(battleId.value);
    }
}

export default ChatCooldown;
