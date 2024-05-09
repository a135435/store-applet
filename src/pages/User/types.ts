import type { RouteName } from '@/routes/enums/routeNameEnum';

export interface ItemInfo{
    url: RouteName | 'toast' ;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>
}