import type { Cache_Key, StorageType } from "@/enum/S/cache";

export type Cache = {
  key: Cache_Key;
  type: StorageType;
  hasEncrypt?: boolean;
  expire?: null | number;
};

export type CacheValueType = string | number | object | [] | null | boolean;

export interface CacheSaveObject {
  value: CacheValueType;
  expire: null | number;
}