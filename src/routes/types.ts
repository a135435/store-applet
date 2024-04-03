import type { RouteName } from "./enums/routeNameEnum";

export interface NavigateDefaultParams{
    url:RouteName,
    /** 跳转参数，会转换成键值对拼接在url后面 */
    props?:Record<string,string|number>
    success?:()=>void,
    fail?:()=>void,
    complete?:()=>void,
}
export interface NavigateToParams extends NavigateDefaultParams{
    events?:{},
}
export interface NavigateBackParams{
    delta?:number,
    success?:()=>void,
    fail?:()=>void,
    complete?:()=>void,
}

export type RoutesMap = Partial<Record<RouteName,RoutePageConfig>>

export interface RoutePageConfig{

}