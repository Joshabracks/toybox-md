import type { MDData } from "./types.js";
export declare function parseInline(text: string): string;
export declare function parseContent(text: string): MDData;
export declare function parseMDFiles(rawData: MDData): Promise<MDData>;
export declare function parseGroups(md: string, heading?: string): Promise<MDData | null>;
//# sourceMappingURL=parse.d.ts.map