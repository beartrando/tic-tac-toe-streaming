import {RawData, WebSocket} from "ws";
import logger from "@shared/logger";
import {SpanKind, withSpan} from "@shared/otel";
import {MessageLogger} from "@shared/persistent-logger";

import * as streamingProto from "../../../contracts/proto/streaming";
import * as errorProto from "../../../contracts/proto/common/error";
import WebsocketHandlerInterface from "../interfaces/websocket-handler.interface";
import SocketEncoding from "../enums/socket-encoding";
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import ChatError from "../../../domain/chat/errors/chat.error";
import ChatWebsocketsRegistry from "../registers/chat-websockets.registry";
import ChatWebsocketSender from "../senders/chat-websocket.sender";
import ChatJoinUseCase from "../../../application/use-cases/chat/chat-join";
import ChatSendUseCase from "../../../application/use-cases/chat/chat-send";
import ChatDisconnectUseCase from "../../../application/use-cases/chat/chat-disconnect";
import {
    WS_INCOMING_CHAT_JOIN_MESSAGE,
    WS_INCOMING_CHAT_SEND_MESSAGE,
} from "../../persistent-logger/stream-constants";

export class ChatHandler implements WebsocketHandlerInterface<streamingProto.ChatRequest> {
    constructor(
        private readonly chatWebsocketsRegistry: ChatWebsocketsRegistry,
        private readonly chatWebsocketSender: ChatWebsocketSender,
        private readonly joinUseCase: ChatJoinUseCase,
        private readonly sendUseCase: ChatSendUseCase,
        private readonly disconnectUseCase: ChatDisconnectUseCase,
        private readonly messageLogger?: MessageLogger,
    ) {
    }

    onConnect(ws: WebSocket, profileId: ProfileId, encoding: SocketEncoding): void {
        this.chatWebsocketsRegistry.registerSocket(ws, profileId, encoding);
    }

    decode(data: RawData, encoding: SocketEncoding): streamingProto.ChatRequest {
        return encoding === SocketEncoding.PLAIN
            ? JSON.parse(data.toString())
            : streamingProto.ChatRequest.decode(data as Uint8Array);
    }

    onInvalidMessage(ws: WebSocket, encoding: SocketEncoding): void {
        this.chatWebsocketSender.sendError(ws, errorProto.ErrorCode.VALIDATION_FAILED, "invalid_message", encoding);
    }

    onClose(ws: WebSocket): void {
        this.disconnectUseCase.execute(ws);
    }

    async handle(
        ws: WebSocket,
        _accessToken: SessionAccessToken,
        profileId: ProfileId,
        payload: streamingProto.ChatRequest,
        encoding: SocketEncoding,
    ): Promise<void> {
        return withSpan(
            'ws.chat.request',
            async () => {
                try {
                    if (payload.join) {
                        this.messageLogger?.logIn(WS_INCOMING_CHAT_JOIN_MESSAGE, payload.join);
                        this.joinUseCase.execute(ws, payload.join.battleId);
                        return;
                    }

                    if (payload.send) {
                        this.messageLogger?.logIn(WS_INCOMING_CHAT_SEND_MESSAGE, payload.send);
                        this.sendUseCase.execute(profileId, payload.send.battleId, payload.send.text);
                        return;
                    }

                    if (payload.ping) {
                        this.chatWebsocketSender.sendPing(ws, encoding);
                        return;
                    }

                    this.onInvalidMessage(ws, encoding);
                } catch (e) {
                    if (e instanceof ChatError) {
                        this.chatWebsocketSender.sendError(
                            ws,
                            errorProto.ErrorCode.VALIDATION_FAILED,
                            e.reason,
                            encoding,
                        );
                        return;
                    }

                    logger.error(`⚠️ chat error:`, e);
                }
            },
            {
                kind: SpanKind.SERVER,
                attributes: {'messaging.system': 'websocket'},
            },
        );
    }
}

export default ChatHandler;
