export interface ItemInfo{
    url: string;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>
}