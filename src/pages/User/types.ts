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