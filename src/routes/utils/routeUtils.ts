import { isString } from "@/utils/isUtils";
import type { RouteName } from "../enums/routeNameEnum";
import { routesMap } from "../maps";

export function getPageUrlByRouteName(routeName:RouteName):string{
    if(routesMap[routeName] && isString(routesMap[routeName].path)){
        return `/${routesMap[routeName].path}`
    }
    else{
        throw new Error(`${routeName}未在map中注册或 path 为空`)
    }
}