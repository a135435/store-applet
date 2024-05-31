import type { RouteName } from '@/routes/enums/routeNameEnum';

export interface ItemInfo{
    url: RouteName | 'toast' ;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>;
    isShow?:boolean;
}
 
export const enum agreementEnum {
    getUserAgreement="192.168.0.220:80/sto-resources/pdfs/UserAgreement.pdf",
    getPrivacyPolicy="192.168.0.220:80/sto-resources/pdfs/PrivacyPolicy.pdf"
}