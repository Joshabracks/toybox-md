import type { MDData } from "./index.js";
export declare function mdDataToHtml(data: MDData): string;
export interface ColorScheme {
    backFill?: string;
    frontFillA?: string;
    frontFillB?: string;
    frontFillC?: string;
}
export interface SiteMetadata {
    title?: string;
    cssPath?: string;
    colorScheme?: ColorScheme;
}
export declare function renderSite(data: MDData, metadata?: SiteMetadata): string;
//# sourceMappingURL=render.d.ts.map