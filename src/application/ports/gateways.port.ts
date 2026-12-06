import BattleId from "../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../domain/profile/value-objects/profile-id.vo";
import UserId from "../../domain/user/value-objects/user-id.vo";
import SessionAccessToken from "../../domain/session/value-objects/session-access-token.vo";
import BattleSnapshot from "./battle-snapshot";

/** Battle-сервис. null — сервис не ответил. */
export interface BattleGateway {
    getMany(battleIds: BattleId[]): Promise<BattleSnapshot[] | null>;
}

/** Matchmaking: найти/создать баттл для игрока. null — баттла нет или сервис не ответил. */
export interface MatchmakingGateway {
    init(profileId: ProfileId, battleId: BattleId | undefined, accessToken: SessionAccessToken): Promise<BattleSnapshot | null>;
}

/** Profile-сервис. null — профиля нет или сервис не ответил. */
export interface ProfileGateway {
    getProfileIdByUser(userId: UserId, accessToken: SessionAccessToken): Promise<ProfileId | null>;
}

/** Запрос бота-соперника в баттл. */
export interface BotRequests {
    requestBot(battleId: BattleId): Promise<void>;
}
