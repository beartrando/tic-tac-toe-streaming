import {WebSocket} from "ws";
import {injectTraceparent} from "@shared/otel";
import * as streamingProto from "../../../contracts/proto/streaming";
import * as errorProto from "../../../contracts/proto/common/error";
import SocketEncoding from "../enums/socket-encoding";
import ChatWebsocketsRegistry from "../registers/chat-websockets.registry";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

export class ChatWebsocketSender {
    constructor(
        private readonly chatWebsocketsRegistry: ChatWebsocketsRegistry,
    ) {
    }

    broadcast(battleId: BattleId, message: streamingProto.ChatMessage): void {
        for (const ws of this.chatWebsocketsRegistry.getBattleSockets(battleId)) {
            const context = this.chatWebsocketsRegistry.getSocketContext(ws);

            this.write(
                ws,
                streamingProto.ChatResponse.create({message}),
                context?.encoding ?? SocketEncoding.PROTOBUF,
            );
        }
    }

    sendError(ws: WebSocket, code: errorProto.ErrorCode, details: string, encoding: SocketEncoding): void {
        this.write(
            ws,
            streamingProto.ChatResponse.create({error: errorProto.ErrorObject.create({code, details})}),
            encoding,
        );
    }

    sendPing(ws: WebSocket, encoding: SocketEncoding): void {
        this.write(ws, streamingProto.ChatResponse.create({ping: {}}), encoding);
    }

    private write(ws: WebSocket, response: streamingProto.ChatResponse, encoding: SocketEncoding): void {
        if (ws.readyState !== WebSocket.OPEN) {
            return;
        }

        response.traceparent = injectTraceparent();

        ws.send(
            encoding === SocketEncoding.PROTOBUF
                ? streamingProto.ChatResponse.encode(response).finish()
                : JSON.stringify(response),
        );
    }
}

export default ChatWebsocketSender;
