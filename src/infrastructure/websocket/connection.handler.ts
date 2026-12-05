import {IncomingMessage} from "http";

import logger from "@shared/logger";
import {runWithTraceparent} from "@shared/otel";

import WebsocketHandlerInterface from "./interfaces/websocket-handler.interface";

import WebsocketConnectionHandlerInterface from "./interfaces/websocket-connection-handler.interface";
import SocketEncoding from "./enums/socket-encoding";
import AuthService from "../auth/service";
import SessionAccessToken from "../../domain/session/value-objects/session-access-token.vo";
import AuthorizeProfileUseCase from "../../application/use-cases/auth/authorize-profile";
import HeartbeatWebSocket from "./types/heartbeat-websocket";
import UserId from "../../domain/user/value-objects/user-id.vo";
import ProfileId from "../../domain/profile/value-objects/profile-id.vo";

export class ConnectionHandler implements WebsocketConnectionHandlerInterface {
    private readonly handlers = new Map<
        string,
        WebsocketHandlerInterface
    >();

    constructor(
        private readonly authService: AuthService,
        private readonly authorizeProfileUseCase: AuthorizeProfileUseCase,
    ) {
    }

    registerHandler(
        route: string,
        handler: WebsocketHandlerInterface,
    ): void {
        this.handlers.set(route, handler);
    }

    buildUrl(req: IncomingMessage): URL {
        return new URL(req.url ?? "/", `http://${req.headers.host}`);
    }

    getAccessToken(req: IncomingMessage): SessionAccessToken | null {
        const url = this.buildUrl(req);

        const value = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? url.searchParams.get("token");

        return value ? new SessionAccessToken(value) : null;
    }

    async handle(ws: HeartbeatWebSocket, req: IncomingMessage): Promise<void> {
        const url = this.buildUrl(req);

        const handler = this.handlers.get(url.pathname);

        if (!handler) {
            logger.warn(`Unknown websocket route: ${url.pathname}`);

            ws.close();
            return;
        }

        const token = this.getAccessToken(req);

        if (!token?.value) {
            ws.close();
            logger.error("❌ Token is missing");
            return;
        }

        let userId: UserId;

        try {
            userId = this.authService.verifyAccessToken(token);
        } catch {
            ws.close();
            logger.error("❌ JWT token is invalid");
            return;
        }

        let profileId: ProfileId;

        try {
            profileId = new ProfileId(url.searchParams.get("profileId") ?? "");

            if (!await this.authorizeProfileUseCase.execute(userId, profileId, token)) {
                ws.close();

                logger.error("❌ JWT token does not match to profile");

                return;
            }
        } catch {
            ws.close();
            logger.error("❌ Failed to authorize profile");

            return;
        }

        const encoding =
            req.headers["x-debug-json"] !== undefined
                ? SocketEncoding.PLAIN
                : SocketEncoding.PROTOBUF;

        handler.onConnect(ws, profileId, encoding);

        ws.on("message", data => {
            let request;

            try {
                request = handler.decode(data, encoding);
            } catch (err) {
                logger.error({err}, "WebSocket message decoding failed");
                handler.onInvalidMessage?.(ws, encoding);
                return;
            }

            try {
                void runWithTraceparent(request.traceparent, () =>
                    handler.handle(
                        ws,
                        token,
                        profileId,
                        request,
                        encoding,
                    ),
                );
            } catch (err) {
                logger.error({err}, "WebSocket message handling failed",);
            }
        });

        ws.on("close", () => {
            handler.onClose(ws);
        });

        ws.on("error", err => {
            logger.error(err);
            handler.onClose(ws);
        });

        ws.isAlive = true;

        ws.on("pong", () => {
            ws.isAlive = true;
        });
    }
}

export default ConnectionHandler;
