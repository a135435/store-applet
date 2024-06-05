import type { RouteName } from '@/routes/enums/routeNameEnum';
import { getURLPrefix } from "@/utils/urlUtils"

export interface ItemInfo{
    url: RouteName | 'toast' ;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>;
    isShow?:boolean;
}
 
export const  agreementEnum = {
    getUserAgreement:`${getURLPrefix()}/sto-resources/pdfs/UserAgreement.pdf`,
    getPrivacyPolicy:`${getURLPrefix()}/sto-resources/pdfs/PrivacyPolicy.pdf`
}