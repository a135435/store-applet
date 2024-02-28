import type { CacheKeysEnum } from "@/enum/cacheKeysEnum";

export type CacheParams = {
    key: CacheKeysEnum;
    hasEncrypt?: boolean;
    expire?: null | number;
};