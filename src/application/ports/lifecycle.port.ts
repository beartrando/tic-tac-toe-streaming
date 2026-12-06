/**
 * Компонент с жизненным циклом (gRPC/HTTP-сервер, очередь, БД, клиенты...).
 * Реализуется в infrastructure, Application управляет им через этот порт.
 */
export interface LifecycleComponent {
    start(): Promise<void> | void;

    stop(): Promise<void> | void;
}

export default LifecycleComponent;
