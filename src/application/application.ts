import logger from "@shared/logger";
import LifecycleComponent from "./ports/lifecycle.port";
import type {ElasticService} from "@shared/persistent-logger";
import {TimerService} from "@shared/timer";
import * as engineProto from "../contracts/proto/engine";
import {WebSocket,} from "ws";

export class Application {
    constructor(
        private readonly grpcService: LifecycleComponent,
        private readonly jobService: LifecycleComponent,
        private readonly messageService: LifecycleComponent,
        private readonly websocketService: LifecycleComponent,
        private readonly engineStreamService: LifecycleComponent,
        private readonly elasticService: ElasticService,
    ) {
    }

    async start(): Promise<void> {
        const shutdown = async () => {
            logger.info("🛑 Shutting down...");

            await this.stop();

            process.exit(0);
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);

        try {
            await this.messageService.start();
            await this.jobService.start();
            await this.grpcService.start();
            await this.websocketService.start();
            await this.engineStreamService.start();

            if (!await this.elasticService.check()) {
                logger.warn(
                    '⚠️ Elasticsearch is unavailable, messages will not be indexed',
                );
            }

            logger.info(
                '🚀 Streaming service started',
            );
        } catch (err) {
            logger.error(
                {err},
                '💥 Failed to start Streaming service',
            );
            process.exit(1);
        }
    }

    async stop() {
        await this.engineStreamService.stop();
        await this.websocketService.stop();
        await this.grpcService.stop();
        await this.jobService.stop();
        await this.messageService.stop();
        await this.elasticService.stop();
    }
}

export default Application;
