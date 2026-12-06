import * as streamingProto from "../../contracts/proto/streaming";
import {BotRequests} from "../../application/ports/gateways.port";
import BattleId from "../../domain/battle/value-objects/battle-id.vo";
import JobService from "./service";

export class JobBotRequests implements BotRequests {
    constructor(
        private readonly jobService: JobService,
        private readonly botConnectingTopic: string,
    ) {
    }

    async requestBot(battleId: BattleId): Promise<void> {
        await this.jobService.enqueue(this.botConnectingTopic, streamingProto.BattleJoinBot.create({battleId: battleId.value}));
    }
}

export default JobBotRequests;
