import {GrpcBattleGateway, GrpcMatchmakingGateway, GrpcProfileGateway} from "../infrastructure/grpc/gateways/grpc.gateways";
import GrpcStreamEngineCommands from "../infrastructure/grpc-stream/engine-commands";
import ChatMessageBroadcaster from "../infrastructure/websocket/senders/chat-message.broadcaster";
import JobBotRequests from "../infrastructure/job/job-bot-requests";
import appConfig from "../infrastructure/app/app.config";
import {WebSocket} from "ws";
import * as engineProto from "../contracts/proto/engine";

import Application from "../application/application";

// Application
import HealthUseCase from "../application/use-cases/health/health";
import StatusUseCase from "../application/use-cases/health/status";
import LivezUseCase from "../application/use-cases/health/livez";
import ReadyzUseCase from "../application/use-cases/health/readyz";

import AuthorizeProfileUseCase from "../application/use-cases/auth/authorize-profile";

import BattleInitUseCase from "../application/use-cases/battle/battle-init";
import BattleMoveUseCase from "../application/use-cases/battle/battle-move";
import BattleLeaveUseCase from "../application/use-cases/battle/battle-leave";
import BattleConnectBotUseCase from "../application/use-cases/battle/battle-connect-bot";
import BattleUpdatedUseCase from "../application/use-cases/battle/battle-updated";
import WebsocketDisconnectUseCase from "../application/use-cases/websocket/websocket-disconnect";

// Infrastructure
import AuthService from "../infrastructure/auth/service";
import GrpcService from "../infrastructure/grpc/service";
import JobService from "../infrastructure/job/service";
import MessageService from "../infrastructure/message/service";
import {TimerCallbackFactoryHolder, TimerService} from "@shared/timer";
import GrpcStreamService from "../infrastructure/grpc-stream/service";
import WebsocketServerService from "../infrastructure/websocket/server.service";

import ProfileClient from "../infrastructure/grpc/clients/profile.client";
import BattleClient from "../infrastructure/grpc/clients/battle.client";
import MatchmakingClient from "../infrastructure/grpc/clients/matchmaking.client";
import EngineStream from "../infrastructure/grpc-stream/channels/engine.stream";

import HealthHandler from "../infrastructure/grpc/handlers/health.handler";
import ConnectionHandler from "../infrastructure/websocket/connection.handler";
import BattleHandler from "../infrastructure/websocket/handlers/battle.handler";

import {StateStore} from "@shared/state-store";
import BattleWebsocketsRegistry from "../infrastructure/websocket/registers/battle-websockets.registry";

import BattleTimeoutCallbackFactory from "../infrastructure/timer/callbacks/battle-timeout-callback-factory";
import WebsocketTimeoutCallbackFactory from "../infrastructure/timer/callbacks/websocket-timeout-callback-factory";
import SocketContext from "../infrastructure/websocket/types/socket-context";
import BattleTimeoutCheckUseCase from "../application/use-cases/battle/battle-timeout-check";
import BattleId from "../domain/battle/value-objects/battle-id.vo";

// Config
import authConfig from "../infrastructure/auth/auth.config";
import grpcConfig from "../infrastructure/grpc/configs/grpc.config";
import jobConfig from "../infrastructure/job/job.config";
import messageConfig from "../infrastructure/message/configs/message.config";
import messageProducersConfig from "../infrastructure/message/configs/producers.config";
import websocketServerConfig from "../infrastructure/websocket/configs/websocket-server.config";
import BattleWebsocketSender from "../infrastructure/websocket/senders/battle-websocket.sender";
import timerConfig from "../infrastructure/timer/config/config";
import BattleStartUseCase from "../application/use-cases/battle/battle-start";
import {ElasticService, MessageLogger} from "@shared/persistent-logger";
import elasticConfig from "../infrastructure/persistent-logger/elastic.config";
import persistentLoggerMessagesConfig from "../infrastructure/persistent-logger/persistent-logger-messages.config";
import {BATTLE_WS_ROUTE, CHAT_WS_ROUTE} from "../infrastructure/websocket/websocket.constants";
import ChatCooldown from "../domain/chat/services/chat-cooldown";
import ChatWebsocketsRegistry from "../infrastructure/websocket/registers/chat-websockets.registry";
import ChatWebsocketSender from "../infrastructure/websocket/senders/chat-websocket.sender";
import ChatHandler from "../infrastructure/websocket/handlers/chat.handler";
import ChatJoinUseCase from "../application/use-cases/chat/chat-join";
import ChatSendUseCase from "../application/use-cases/chat/chat-send";
import ChatCloseBattleUseCase from "../application/use-cases/chat/chat-close-battle";
import ChatDisconnectUseCase from "../application/use-cases/chat/chat-disconnect";


function buildApplication(): Application {
    /*
     * Infrastructure services
     */

    // Elasticsearch: транспортные сообщения (in/out)
    const elasticService = new ElasticService(elasticConfig);

    const messageLogger = new MessageLogger(elasticService, persistentLoggerMessagesConfig);

    const authService = new AuthService(authConfig);

    const jobService = new JobService(
        jobConfig,
        messageConfig,
        messageProducersConfig,
    );

    const messageService = new MessageService(messageConfig);

    const timerCallbackFactoryHolder =
        new TimerCallbackFactoryHolder<WebSocket>();

    const timerService =
        new TimerService<WebSocket, WebSocket>(
            timerCallbackFactoryHolder,
            timerConfig.iddleWebsocketTimeLimit,
        );

    /*
     * Таймер простоя баттлов: активность по баттлу перезапускает его,
     * по срабатыванию баттл опрашивается каждые battlePollIntervalSeconds
     */
    const battleTimerCallbackFactoryHolder =
        new TimerCallbackFactoryHolder<BattleId>();

    const battleTimerService =
        new TimerService<string, BattleId>(
            battleTimerCallbackFactoryHolder,
            timerConfig.battleIdleTimeoutSeconds,
        );

    const grpcStreamService =
        new GrpcStreamService<engineProto.BattleRequest>();


    /*
     * External client
     */

    const profileClient =
        new ProfileClient(grpcConfig.serviceProfileUrl, messageLogger);

    const battleClient =
        new BattleClient(grpcConfig.serviceBattleUrl, messageLogger);

    const matchmakingClient =
        new MatchmakingClient(grpcConfig.serviceMatchmakingUrl, messageLogger);


    /*
     * State
     */

    const socketContextStore =
        new StateStore<WebSocket, SocketContext>();

    const battleWebsocketsStore =
        new StateStore<string, Set<WebSocket>>();

    /*
     * WebSocket infrastructure
     */

    const battleWebsocketsRegistry = new BattleWebsocketsRegistry(socketContextStore, battleWebsocketsStore);

    const battleWebsocketSender = new BattleWebsocketSender(battleWebsocketsRegistry, battleTimerService);

    const chatWebsocketsRegistry = new ChatWebsocketsRegistry();

    const chatWebsocketSender = new ChatWebsocketSender(chatWebsocketsRegistry);


    /*
     * Application — chat
     */

    const chatCooldown = new ChatCooldown();

    const chatJoinUseCase = new ChatJoinUseCase(chatWebsocketsRegistry);

    const chatSendUseCase = new ChatSendUseCase(chatCooldown, new ChatMessageBroadcaster(chatWebsocketSender));

    const chatCloseBattleUseCase = new ChatCloseBattleUseCase(chatWebsocketsRegistry, chatCooldown);

    const chatDisconnectUseCase = new ChatDisconnectUseCase(chatWebsocketsRegistry);


    /*
     * Application — auth
     */

    const authorizeProfileUseCase =
        new AuthorizeProfileUseCase(
            new GrpcProfileGateway(profileClient),
        );


    /*
     * Application — battle
     */

    const engineCommands = new GrpcStreamEngineCommands(grpcStreamService);

    const battleLeaveUseCase =
        new BattleLeaveUseCase(
            engineCommands,
        );

    const battleCreateUseCase =
        new BattleInitUseCase(
            battleWebsocketSender,
            battleWebsocketsRegistry,
            new GrpcMatchmakingGateway(matchmakingClient),
        );

    const battleStartUseCase =
        new BattleStartUseCase(
            engineCommands,
        );

    const battleMoveUseCase =
        new BattleMoveUseCase(
            engineCommands,
        );

    const battleConnectBotUseCase =
        new BattleConnectBotUseCase(
            new JobBotRequests(jobService, messageProducersConfig.botConnectingRequest),
            battleWebsocketsRegistry,
        );

    const websocketDisconnectUseCase = new WebsocketDisconnectUseCase(
        battleWebsocketsRegistry,
        battleLeaveUseCase,
        timerService
    );

    /*
     * Timer callbacks
     */

    const websocketTimeoutCallbackFactory =
        new WebsocketTimeoutCallbackFactory(websocketDisconnectUseCase);

    timerCallbackFactoryHolder.factory =
        websocketTimeoutCallbackFactory;

    const battleTimeoutCheckUseCase = new BattleTimeoutCheckUseCase(
        new GrpcBattleGateway(battleClient),
        battleWebsocketsRegistry,
        battleWebsocketSender,
        chatCloseBattleUseCase,
        timerConfig.battlePollMaxMisses,
    );

    const battleTimeoutCallbackFactory = new BattleTimeoutCallbackFactory(
        battleTimeoutCheckUseCase,
        battleTimerService,
        timerConfig.battlePollIntervalSeconds,
    );

    battleTimerCallbackFactoryHolder.factory = battleTimeoutCallbackFactory;


    /*
     * WebSocket handlers
     */

    const battleHandler =
        new BattleHandler(
            timerService,
            battleTimerService,
            battleWebsocketsRegistry,
            websocketDisconnectUseCase,
            battleCreateUseCase,
            battleStartUseCase,
            battleMoveUseCase,
            battleConnectBotUseCase,
            battleLeaveUseCase,
            messageLogger,
        );


    const connectionHandler =
        new ConnectionHandler(
            authService,
            authorizeProfileUseCase,
        );

    connectionHandler.registerHandler(
        BATTLE_WS_ROUTE,
        battleHandler,
    );

    const chatHandler =
        new ChatHandler(
            chatWebsocketsRegistry,
            chatWebsocketSender,
            chatJoinUseCase,
            chatSendUseCase,
            chatDisconnectUseCase,
            messageLogger,
        );

    connectionHandler.registerHandler(
        CHAT_WS_ROUTE,
        chatHandler,
    );

    const websocketService =
        new WebsocketServerService(
            websocketServerConfig,
            connectionHandler,
        );


    /*
     * Engine stream
     */

    const battleUpdatedUseCase = new BattleUpdatedUseCase(battleWebsocketSender, battleWebsocketsRegistry, chatCloseBattleUseCase);

    const engineStream =
        new EngineStream(
            grpcConfig.serviceEngineUrl,
            battleUpdatedUseCase,
            messageLogger,
        );

    grpcStreamService.stream = engineStream;


    /*
     * Health
     */

    const healthUseCase =
        new HealthUseCase(
            jobService,
            messageService,
            websocketService,
            grpcStreamService,
            appConfig,
        );

    const statusUseCase = new StatusUseCase(appConfig);
    const livezUseCase = new LivezUseCase();
    const readyzUseCase = new ReadyzUseCase();

    const healthHandler =
        new HealthHandler(
            healthUseCase,
            statusUseCase,
            livezUseCase,
            readyzUseCase,
        );


    /*
     * gRPC
     */

    const grpcService =
        new GrpcService(
            grpcConfig.port,
            healthHandler,
        );


    /*
     * Application
     */

    return new Application(
        grpcService,
        jobService,
        messageService,
        websocketService,
        grpcStreamService,
        elasticService,
    );
}

export default buildApplication;
