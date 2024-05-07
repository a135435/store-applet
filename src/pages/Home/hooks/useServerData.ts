import { ref } from "vue";
import consult from "@/static/images/home/consult.png";
import selfTest from "@/static/images/home/selfTest.png";
import perferentail from "@/static/images/home/perferentail.png";
import integral from "@/static/images/home/integral.png";
import Group_consult from "@/static/images/home/Group_consult.png";
import Group_test from "@/static/images/home/Group_test.png";
import Group_prefer from "@/static/images/home/Group_prefer.png";
import Group_integral from "@/static/images/home/Group_integral.png";
type Color = "#3582F6" | "#34CA8F" | "#F85158" | "#3582F7" | "#FFAA56";
export type ServerKeys = "consult" | "selfTest" | "perferentail" | "integral";
export interface Server {
    key:ServerKeys;
    name: string;
    subName: string;
    icon: string;
    bgUrl: string;
    nameColor: Color;
    subNameColor: Color;
}
export default function () {
    const serverData = ref<Server[]>([
        {
            key:"consult",
            name:"用药咨询",
            subName:"药师医师答疑",
            icon:consult,
            bgUrl:Group_consult,
            nameColor:"#3582F6",
            subNameColor:'#3582F7',
        },
        {
            key:"selfTest",
            name:"健康自测",
            subName:"测评问卷易答",
            icon:selfTest,
            bgUrl:Group_test,
            nameColor:"#34CA8F",
            subNameColor:'#34CA8F',
        },
        {
            key:"perferentail",
            name:"领取优惠",
            subName:"在这买真省钱",
            icon:perferentail,
            bgUrl:Group_prefer,
            nameColor:"#F85158",
            subNameColor:'#F85158',
        },
        {
            key:"integral",
            name:"积分换购",
            subName:"不花钱免费拿",
            icon:integral,
            bgUrl:Group_integral,
            nameColor:"#FFAA56",
            subNameColor:'#FFAA56',
        },
    ])
    return {
        serverData,
    }
}