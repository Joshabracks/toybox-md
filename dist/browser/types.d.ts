export interface MDData {
    [key: string]: string | MDData;
}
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
//# sourceMappingURL=types.d.ts.map