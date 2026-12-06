import * as grpc from "@grpc/grpc-js";
import * as authProto from "../../../contracts/proto/auth";
import * as battleProto from "../../../contracts/proto/battle";
import * as matchmakingProto from "../../../contracts/proto/matchmaking";
import {BattleGateway, MatchmakingGateway, ProfileGateway} from "../../../application/ports/gateways.port";
import BattleSnapshot from "../../../application/ports/battle-snapshot";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import UserId from "../../../domain/user/value-objects/user-id.vo";
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import BattleClient from "../clients/battle.client";
import MatchmakingClient from "../clients/matchmaking.client";
import ProfileClient from "../clients/profile.client";
import BattleProtoMapper from "../mappers/battle.proto.mapper";
import AuthHelper from "../helpers/auth.helper";

export class GrpcBattleGateway implements BattleGateway {
    constructor(private readonly client: BattleClient) {
    }

    async getMany(battleIds: BattleId[]): Promise<BattleSnapshot[] | null> {
        const response = await this.client.getMany(
            battleProto.BattleIdsRequest.create({battleIds: battleIds.map(id => id.value)}),
            new grpc.Metadata(),
        );

        if (!response?.battles) {
            return null;
        }

        return response.battles.items.map(BattleProtoMapper.toSnapshot);
    }
}

export class GrpcMatchmakingGateway implements MatchmakingGateway {
    constructor(private readonly client: MatchmakingClient) {
    }

    async init(profileId: ProfileId, battleId: BattleId | undefined, accessToken: SessionAccessToken): Promise<BattleSnapshot | null> {
        const response = await this.client.init(
            matchmakingProto.BattleInitRequest.create({
                profileId: profileId.value,
                battleId: battleId ? battleId.value : undefined,
            }),
            AuthHelper.getMetadata(accessToken),
        );

        return response?.battle ? BattleProtoMapper.toSnapshot(response.battle) : null;
    }
}

export class GrpcProfileGateway implements ProfileGateway {
    constructor(private readonly client: ProfileClient) {
    }

    async getProfileIdByUser(userId: UserId, accessToken: SessionAccessToken): Promise<ProfileId | null> {
        const response = await this.client.getByUser(
            authProto.UserIdRequest.create({userId: userId.value}),
            AuthHelper.getMetadata(accessToken),
        );

        return response?.profile?.id ? new ProfileId(response.profile.id) : null;
    }
}
