import type { MDData } from "./types.js";
import {
  access,
  readdir as fsReaddir,
  readFile,
  constants,
} from "node:fs/promises";
import { join } from "node:path";

export async function readdir(dirPath: string): Promise<MDData | null> {
  const data = await _readdir(dirPath);
  if (!data) return data;
  const dirName: string =
    dirPath.match(/[/\\]([^/\\]+)$/)?.[1] || ("" as string);
  return data[dirName] as MDData;
}

// recursively gets files from given directory filepath
async function _readdir(dirPath: string): Promise<MDData | null> {
  const hasAccess = await access(dirPath, constants.R_OK | constants.W_OK)
    .then(() => true)
    .catch((err) => (err ? false : true));
  if (!hasAccess) return null;
  const dirName: string =
    dirPath.match(/[/\\]([^/\\]+)$/)?.[1] || ("" as string);
  const dirData: MDData = {};
  const entries = await fsReaddir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await _readdir(fullPath);
      if (sub) dirData[entry.name] = sub[entry.name];
    } else if (entry.name.endsWith(".md")) {
      dirData[entry.name] = await readFile(fullPath, "utf-8");
    }
  }
  return { [dirName]: dirData };
}
