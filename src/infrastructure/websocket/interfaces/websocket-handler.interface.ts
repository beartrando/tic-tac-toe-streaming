import {RawData, WebSocket} from "ws";
import SocketEncoding from "../enums/socket-encoding";
import SessionAccessToken from "../../../domain/session/value-objects/session-access-token.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";

export interface WebsocketRequest {
    traceparent: string;
}

/**
 * Обработчик одного websocket-маршрута.
 * ConnectionHandler делает общую часть (auth, выбор маршрута, encoding),
 * всё маршрутно-специфичное — здесь.
 */
export interface WebsocketHandlerInterface<TRequest extends WebsocketRequest = WebsocketRequest> {
    onConnect(
        ws: WebSocket,
        profileId: ProfileId,
        encoding: SocketEncoding,
    ): void;

    decode(
        data: RawData,
        encoding: SocketEncoding,
    ): TRequest;

    onInvalidMessage?(
        ws: WebSocket,
        encoding: SocketEncoding,
    ): void;

    handle(
        ws: WebSocket,
        jwt: SessionAccessToken,
        profileId: ProfileId,
        payload: TRequest,
        encoding: SocketEncoding,
    ): Promise<void>;

    onClose(ws: WebSocket): void;
}

export default WebsocketHandlerInterface;
