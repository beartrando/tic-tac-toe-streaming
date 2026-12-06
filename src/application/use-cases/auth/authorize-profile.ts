import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import UserId from "../../../domain/user/value-objects/user-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import {ProfileGateway} from "../../ports/gateways.port";

export class AuthorizeProfileUseCase {
    constructor(
        private readonly profileGateway: ProfileGateway,
    ) {
    }

    async execute(
        userId: UserId,
        profileId: ProfileId,
        accessToken: SessionAccessToken,
    ): Promise<boolean> {
        const userProfileId = await this.profileGateway.getProfileIdByUser(userId, accessToken);

        return userProfileId !== null && userProfileId.equals(profileId);
    }
}

export default AuthorizeProfileUseCase;
