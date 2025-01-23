import type { RouteName } from '@/routes/enums/routeNameEnum';
import { getStorePCPrefix, getURLPrefix } from "@/utils/urlUtils"

export interface ItemInfo{
    url: RouteName | 'toast' ;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>;
    isShow?:boolean;
}

export const enum PreType{
    /** 已开方*/
    HasOpen = 'hasOpen',
    /** 未开方*/
    NotOpen = 'notOpen',
}