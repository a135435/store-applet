
import type { CacheParams } from "./type";
import { CacheKeysEnum } from "@/enum/cacheKeysEnum";

export const CacheConfig: Record<string, CacheParams> = {
  UserInfo: {
    key: CacheKeysEnum.userInfo,
    expire: 60 * 60 * 24 * 7,
  },
};
