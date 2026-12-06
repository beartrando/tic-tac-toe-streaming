/**
 * Компонент, который умеет проверить своё состояние (для health).
 */
export interface HealthCheckable {
    check(): Promise<boolean>;
}

export default HealthCheckable;
