/**
 * Сведения о приложении (имя/версия/окружение) — передаются из конфигурации при сборке.
 */
export interface AppInfo {
    appName: string;
    appVersion: string;
    appEnv: string;
}

export default AppInfo;
