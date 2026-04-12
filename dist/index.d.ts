export { mdDataToHtml, renderSite } from "./render.js";
export type { ColorScheme, SiteMetadata } from "./render.js";
export interface MDData {
    [key: string]: string | MDData;
}
export declare function readdir(dirPath: string): Promise<MDData | null>;
export declare function parseInline(text: string): string;
export declare function parseContent(text: string): MDData;
export declare function parseMDFiles(rawData: MDData): Promise<MDData>;
export declare function parseGroups(md: string, heading?: string): Promise<MDData | null>;
//# sourceMappingURL=index.d.ts.map