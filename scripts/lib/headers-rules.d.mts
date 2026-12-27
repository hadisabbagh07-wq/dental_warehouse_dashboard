export function apiOrigin(apiBaseUrl: string): string;
export function imageOrigins(list?: string): string[];
export function contentSecurityPolicy(apiBaseUrl: string, extraImageOrigins?: string): string;
export function headersFile(apiBaseUrl: string, extraImageOrigins?: string): string;
