import { ref } from "vue";
import { generatePoster,generateProPoster, getCourseDetailById } from "@/services/api/S/stream";
import { generateMiniProgramQrCode } from '@/services/api//wxChat';
import {useMessages} from "@/hooks/S/useMessage"
import { mergeQRCodeToBgPic, transformMinioSrc } from "@/utils/fileUtils";
import QRcode from "qrcode";
import { transExamUrl } from "@/utils/commonUtils-stream";
import { DomainType, useDomainList } from "./useDomainList";
import { createPoolLink, judgeExpireSecond } from "@/utils/poolUtils-stream";
import { useLocalTimeCalibration } from "@/hooks/useLocalTimeCalibration";
import { convertToISO8601CST } from "@/utils/dateUtil";
import { isString } from "@/utils/isUtils";
import { getOriginPoolLink } from "@/utils/http/urlUtils";
const { calcDiff } = useLocalTimeCalibration()

export function useCreateSharePoster(code:string){
    const {createMessageError,createMessageInfo} = useMessages()
    const isCreateSharePosterLoadingRef = ref(false);

    async function getSharePosterSrc(){
        if(isCreateSharePosterLoadingRef.value){
            createMessageInfo('正在生成分享海报,请勿重复点击')
            return 
        }
        try{
            isCreateSharePosterLoadingRef.value = true
            const {
                baseImage,
                link,
                qrcodeHeight,
                qrcodeWidth,
                xcoordinate,
                ycoordinate
            } = await generatePoster(code)
            let examLink = link
            try{
                const {getRandomDomain} = useDomainList()
                let _link = link
                try{
                    const domainMap = await getRandomDomain(DomainType.RawLink)
                    if(domainMap.randomDomain){
                        _link = _link.replace(domainMap.originDomain,domainMap.randomDomain)
                    }
                }
                catch(e){}
                let examLink = _link
                try{
                    const resp = await getCourseDetailById(code,true)
                    calcDiff(Number(resp.timestamp))
                    const courseDetail = resp.data
                    const courseEndTimestamp = new Date(convertToISO8601CST(courseDetail.playType === 0? courseDetail.playEndTime : courseDetail.liveStreamingEnd)).getTime()
                    const maxVaild = judgeExpireSecond(courseEndTimestamp)
                    examLink = await createPoolLink(1,link,maxVaild)
                }
                catch(e){
                    throw new Error(`中台链接异常:${e}`)
                    examLink  = _link
                }
                
                const base64Src = await QRcode.toDataURL(getOriginPoolLink(transExamUrl(examLink)))
                const posterBase64 = await mergeQRCodeToBgPic({
                    bgSrc:baseImage,
                    qrCodeConfig:{
                        src:base64Src,
                        x:Number(xcoordinate),
                        y:Number(ycoordinate),
                        width:Number(qrcodeWidth),
                        height:Number(qrcodeHeight)
                    }
                })
                return posterBase64
            }
            catch(e){
                if(isString(e)){
                    createMessageError(e)
                }
                else{
                    createMessageError(e.message|| '海报生成异常')
                }
            }
            finally{
                isCreateSharePosterLoadingRef.value = false
            }
        }
        catch(e){
            createMessageError(`获取海报数据异常:${e}`)
        }
        finally{
            isCreateSharePosterLoadingRef.value = false
        }
    }

    /** 小程序二维码 */
    async function getMiniProgramQRcode(){
        if(isCreateSharePosterLoadingRef.value){
            createMessageInfo('正在生成小程序二维码,请勿重复点击');
            return 
        }
        try {
            isCreateSharePosterLoadingRef.value = true
            const {
                baseImage,
                miniProgramQrCode,
                qrcodeHeight,
                qrcodeWidth,
                xcoordinate,
                ycoordinate
            } = await generateMiniProgramQrCode({ courseId: code });
            if(miniProgramQrCode) {
                const posterBase64 = await mergeQRCodeToBgPic({
                    bgSrc: baseImage,
                    qrCodeConfig: {
                        src: miniProgramQrCode,
                        x: Number(xcoordinate),
                        y: Number(ycoordinate),
                        width: Number(qrcodeWidth),
                        height: Number(qrcodeHeight)
                    }
                })
                return posterBase64
            }
        } catch (error) {
          createMessageError('生成小程序二维码' + error);
        } finally{
          isCreateSharePosterLoadingRef.value = false;
        }
    }

    return {
        isCreateSharePosterLoadingRef,
        getSharePosterSrc,
        getMiniProgramQRcode
    }
}
//直播课生成商品海报
const isCreateSharePosterLoadingRefs = ref(false);
export function useCreateProSharePoster(code:string){
    const {createMessageError,createMessageInfo} = useMessages()
    async function getSharePosterSrc(){
        if(isCreateSharePosterLoadingRefs.value){
            createMessageInfo('正在生成商品海报,请勿重复点击')
            return 
        }
        try{
            isCreateSharePosterLoadingRefs.value = true
            const {
                groupMgrImg,
                groupMgrName,
                stoProductImg,
                stoProductName,
                mallQrCodePath,
            } = await generateProPoster(code)
            try{
                const posterData = {
                    groupMgrImg:groupMgrImg,
                    groupMgrName:groupMgrName,
                    stoProductImg:stoProductImg,
                    stoProductName:stoProductName,
                    mallQrCodePath:mallQrCodePath
                }
                return posterData
            }
            catch(e){
                createMessageError(e)
            }
            finally{
                isCreateSharePosterLoadingRefs.value = false
            }
        }
        catch(e){
            createMessageError(e || "获取商品海报数据异常")
        }
        finally{
            isCreateSharePosterLoadingRefs.value = false
        }
    }
    return {
        isCreateSharePosterLoadingRefs,
        getSharePosterSrc
    }
}