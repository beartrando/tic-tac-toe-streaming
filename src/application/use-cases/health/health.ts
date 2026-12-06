import * as healthProto from "../../../contracts/proto/common/health";
import HealthCheckable from "../../ports/health-check.port";
import AppInfo from "../../ports/app-info.port";
import * as engineProto from "../../../contracts/proto/engine";

export class HealthUseCase {
    constructor(
        private readonly jobService: HealthCheckable,
        private readonly messageService: HealthCheckable,
        private readonly websocketService: HealthCheckable,
        private readonly engineStreamService: HealthCheckable,
        private readonly appInfo: AppInfo,
    ) {
    }

    async execute(): Promise<healthProto.HealthReport> {
        const [jobOk, messageOk, websocketOk, engineStreamOk] = await Promise.all([
            this.jobService.check(),
            this.messageService.check(),
            this.websocketService.check(),
            this.engineStreamService.check(),
        ]);

        const components = {
            job: jobOk,
            message: messageOk,
            websocket: websocketOk,
            engineStream: engineStreamOk,
        };

        return {
            service: this.appInfo.appName,
            status: this.toHealthStatus(
                Object.values(components).every(Boolean),
            ),
            components: Object.fromEntries(
                Object.entries(components).map(([name, ok]) => [
                    name,
                    this.toHealthStatus(ok),
                ]),
            ),
            timestamp: new Date(),
        };
    }

    private toHealthStatus(ok: boolean): healthProto.HealthStatus {
        return ok
            ? healthProto.HealthStatus.HEALTH_STATUS_OK
            : healthProto.HealthStatus.HEALTH_STATUS_FAIL;
    }
}

export default HealthUseCase;
